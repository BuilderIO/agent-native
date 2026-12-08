import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath } from "node:url";

import {
  MCP_LEGACY_ROUTE_PREFIX,
  MCP_PUBLIC_ROUTE_PREFIX,
} from "../mcp/route-paths.js";
import { docsUrl } from "../shared/docs-url.js";
import { loadOptionalPeer } from "../shared/optional-peer.js";
import {
  buildAppSkillPack,
  ensureAppSkill,
  loadAppSkillManifest,
  normalizeAppSkillManifest,
  type AppSkillManifest,
  type LoadedAppSkillManifest,
} from "./app-skill.js";
import {
  readConnectClientPreferences,
  resolveClients,
  runConnect,
  supportsRemoteMcpOAuth,
  writeConnectClientPreferences,
} from "./connect.js";
import {
  CONTEXT_XRAY_SKILL_MD,
  installLocalContextXray,
} from "./context-xray-local.js";
import {
  copyFollowingLinks,
  linkKind,
  replaceFollowingLinks,
} from "./copy-following-links.js";
import {
  detectInstalledClients,
  isHomeDirectory,
} from "./installed-clients.js";
import { CLIENTS, configPathFor, type ClientId } from "./mcp-config-writers.js";
import {
  installScreenMemoryForClient,
  resolveScreenMemoryStoreDir,
} from "./mcp.js";
import { shimSpawnTarget } from "./process.js";
import {
  createAgentSymlink,
  prepareAgentSymlink,
  setupAgentSymlinks,
} from "./setup-agents.js";
import {
  ASSETS_SKILL_MD,
  AN_COMMANDS,
  AN_SKILL_MD,
  CANVAS_REFERENCE_MD,
  CONNECTION_REFERENCE_MD,
  CONTENT_SKILL_MD,
  DESIGN_EXPLORATION_SKILL_MD,
  DESIGN_REMIX_SKILL_MD,
  DESIGN_VISUAL_EDIT_SKILL_MD,
  DOCUMENT_QUALITY_REFERENCE_MD,
  EXEMPLAR_REFERENCE_MD,
  HELP,
  LOCAL_FILES_REFERENCE_MD,
  REWIND_SKILL_MD,
  TURN_INTO_APP_ATTACHMENTS_REFERENCE_MD,
  TURN_INTO_APP_FRESH_PROJECT_REFERENCE_MD,
  TURN_INTO_APP_LOCAL_RUN_AND_DEPLOY_REFERENCE_MD,
  TURN_INTO_APP_OPENAI_YAML,
  TURN_INTO_APP_REVIEW_LOOP_REFERENCE_MD,
  TURN_INTO_APP_SKILL_MD,
  TURN_INTO_APP_SOURCE_BRIEF_REFERENCE_MD,
  TURN_INTO_APP_SPREADSHEET_SOURCE_REFERENCE_MD,
  TURN_INTO_APP_UI_ARCHETYPES_REFERENCE_MD,
  TURN_INTO_APP_UI_DIRECTION_REFERENCE_MD,
  TURN_INTO_APP_UI_PALETTES_REFERENCE_MD,
  TURN_INTO_APP_WHERE_IT_RUNS_REFERENCE_MD,
  VISUAL_PLANS_SKILL_MD,
  VISUAL_RECAP_SKILL_MD,
  VISUALIZE_REPO_SKILL_MD,
  WIREFRAME_REFERENCE_MD,
} from "./skills-content/index.js";
import { createCliTelemetry, type CliTelemetry } from "./telemetry.js";
import { applyTemplateLayer, readTemplateLayer } from "./template-layer.js";
import { allTemplateNames } from "./templates-meta.js";
import {
  CLIPS_TEMPLATE_SHARED_SKILLS,
  CHAT_STARTER_SKILLS,
  DEFAULT_TEMPLATE_SHARED_SKILLS,
  DISPATCH_TEMPLATE_SHARED_SKILLS,
  DOMAIN_TEMPLATE_SHARED_SKILLS,
  FACTORY_TEMPLATE_SHARED_SKILLS,
  BUILDER_CODE_STARTER_SKILLS,
  HEADLESS_TEMPLATE_SHARED_SKILLS,
  WORKSPACE_SKILLS,
} from "./workspace-skill-policy.js";
import {
  linkWorkspaceSkills,
  removeCopiedFrameworkSkills,
} from "./workspacify.js";

export {
  CANVAS_REFERENCE_MD,
  CONNECTION_REFERENCE_MD,
  DOCUMENT_QUALITY_REFERENCE_MD,
  EXEMPLAR_REFERENCE_MD,
  LOCAL_FILES_REFERENCE_MD,
  VISUAL_PLANS_SKILL_MD,
  VISUAL_RECAP_SKILL_MD,
  VISUALIZE_REPO_SKILL_MD,
  WIREFRAME_REFERENCE_MD,
};

export const BUILT_IN_APP_SKILLS = {
  "agent-native": {
    skillName: "an",
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "agent-native",
      displayName: "Agent-Native",
      description:
        "Open and operate granted Agent-Native apps through Dispatch MCP, with inline app surfaces and current browser screen state.",
      hosted: {
        url: "https://dispatch.agent-native.com",
        mcpUrl: "https://dispatch.agent-native.com/mcp",
      },
      mcp: {
        serverName: "agent-native-dispatch",
        aliases: ["dispatch"],
      },
      auth: {
        mode: "oauth",
        setup:
          "Authenticate the Dispatch MCP connector in the host app. The app's embedded browser owns the user's sign-in session; no credentials are stored in the skill.",
      },
      surfaces: [
        {
          id: "agent-native-app",
          path: "/",
          description:
            "Open a granted Agent-Native app or focused app route inline in a compatible MCP host.",
        },
      ],
      skills: [
        {
          path: "skills/an",
          visibility: "exported",
          exportAs: "an",
        },
      ],
      hostAdapters: [
        "codex-plugin",
        "claude-marketplace",
        "vercel-skills",
        "plain-skill",
        "claude-skill",
        "chatgpt-mcp",
        "generic-mcp",
      ],
    }),
    skillMarkdown: AN_SKILL_MD,
  },
  assets: {
    skillName: "assets",
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "assets",
      displayName: "Assets",
      description:
        "Create, search, select, and export brand image and video assets from the Assets app.",
      hosted: {
        url: "https://assets.agent-native.com",
        mcpUrl: "https://assets.agent-native.com/mcp",
      },
      mcp: { serverName: "agent-native-assets" },
      auth: {
        mode: "oauth",
        setup:
          "Authenticate with the Assets MCP connector in the host app. No shared secrets are stored in skill files.",
      },
      surfaces: [
        {
          id: "asset-picker",
          action: "open-asset-picker",
          path: "/picker",
          mediaTypes: ["image", "video"],
          defaultMediaType: "image",
        },
      ],
      skills: [
        {
          path: "skills/assets",
          visibility: "exported",
          exportAs: "assets",
        },
      ],
      hostAdapters: [
        "codex-plugin",
        "claude-marketplace",
        "vercel-skills",
        "plain-skill",
        "claude-skill",
        "chatgpt-mcp",
        "generic-mcp",
      ],
    }),
    skillMarkdown: ASSETS_SKILL_MD,
  },
  content: {
    skillName: "content",
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "content",
      displayName: "Content",
      description:
        "Edit docs, blogs, resources, and MDX content through the Content app, including database-backed local-folder sources.",
      hosted: {
        url: "https://content.agent-native.com",
        mcpUrl: "https://content.agent-native.com/mcp",
      },
      mcp: { serverName: "agent-native-content" },
      auth: {
        mode: "oauth",
        setup:
          "Authenticate with the Content MCP connector in the host app. Local-folder synchronization requires a local Content app, Agent-Native Desktop, or trusted local bridge for filesystem access.",
      },
      surfaces: [
        {
          id: "content-documents",
          action: "list-documents",
          path: "/",
        },
        {
          id: "content-local-files",
          action: "share-local-file-document",
          path: "/local-files",
        },
      ],
      skills: [
        {
          path: "skills/content",
          visibility: "exported",
          exportAs: "content",
        },
      ],
      hostAdapters: [
        "codex-plugin",
        "claude-marketplace",
        "vercel-skills",
        "plain-skill",
        "claude-skill",
        "chatgpt-mcp",
        "generic-mcp",
      ],
    }),
    skillMarkdown: CONTENT_SKILL_MD,
  },
  rewind: {
    skillName: "rewind",
    screenMemoryMcp: true,
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "rewind",
      displayName: "Rewind",
      description:
        "Retrieve recent local Clips screen memory, chapters, transcripts, and exact frames through a privacy-preserving agent workflow.",
      hosted: {
        url: "https://clips.agent-native.com",
        mcpUrl: "https://clips.agent-native.com/mcp",
      },
      mcp: { serverName: "clips-screen-memory" },
      auth: { mode: "none" },
      surfaces: [
        {
          id: "rewind-memory",
          path: "/",
          description:
            "Search and inspect the user's local Clips Rewind memory through a bounded local MCP broker.",
        },
      ],
      skills: [
        {
          path: "skills/rewind",
          visibility: "exported",
          exportAs: "rewind",
        },
      ],
      hostAdapters: ["plain-skill", "claude-skill", "generic-mcp"],
    }),
    skillMarkdown: REWIND_SKILL_MD,
  },
  design: {
    skillName: "design-exploration",
    extraSkills: {
      "visual-edit": DESIGN_VISUAL_EDIT_SKILL_MD,
      remix: DESIGN_REMIX_SKILL_MD,
    },
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "design",
      displayName: "Design",
      description:
        "Explore, compare, iterate, and export interactive UI design prototypes from the Design app.",
      hosted: {
        url: "https://design.agent-native.com",
        mcpUrl: "https://design.agent-native.com/mcp",
      },
      mcp: { serverName: "agent-native-design" },
      auth: {
        mode: "oauth",
        setup:
          "Authenticate with the Design MCP connector in the host app. No shared secrets are stored in skill files.",
      },
      surfaces: [
        {
          id: "design-exploration",
          action: "present-design-variants",
          path: "/design",
        },
        {
          id: "visual-edit",
          action: "add-localhost-screens",
          path: "/design",
        },
        {
          id: "remix",
          action: "add-localhost-screens",
          path: "/design",
        },
      ],
      skills: [
        {
          path: "skills/design-exploration",
          visibility: "exported",
          exportAs: "design-exploration",
        },
        {
          path: "skills/visual-edit",
          visibility: "exported",
          exportAs: "visual-edit",
        },
        {
          path: "skills/remix",
          visibility: "exported",
          exportAs: "remix",
        },
      ],
      hostAdapters: [
        "codex-plugin",
        "claude-marketplace",
        "vercel-skills",
        "plain-skill",
        "claude-skill",
        "chatgpt-mcp",
        "generic-mcp",
      ],
    }),
    skillMarkdown: DESIGN_EXPLORATION_SKILL_MD,
  },
  "visual-plans": {
    skillName: "visual-plan",
    extraSkills: {
      "visual-recap": VISUAL_RECAP_SKILL_MD,
      "visualize-repo": VISUALIZE_REPO_SKILL_MD,
    },
    extraFiles: {
      "visual-plan": {
        "references/wireframe.md": WIREFRAME_REFERENCE_MD,
        "references/canvas.md": CANVAS_REFERENCE_MD,
        "references/document-quality.md": DOCUMENT_QUALITY_REFERENCE_MD,
        "references/exemplar.md": EXEMPLAR_REFERENCE_MD,
        "references/connection.md": CONNECTION_REFERENCE_MD,
        "references/local-files.md": LOCAL_FILES_REFERENCE_MD,
      },
      "visual-recap": {
        "references/wireframe.md": WIREFRAME_REFERENCE_MD,
        "references/connection.md": CONNECTION_REFERENCE_MD,
        "references/local-files.md": LOCAL_FILES_REFERENCE_MD,
      },
    },
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "visual-plans",
      displayName: "Agent-Native Plan",
      description:
        "Create rich interactive visual plans, recaps, and repo-native visual docs with diagrams, file maps, annotated code and diffs, API/schema summaries, feedback, and HTML export.",
      hosted: {
        url: "https://plan.agent-native.com",
        mcpUrl: "https://plan.agent-native.com/mcp",
      },
      mcp: { serverName: "plan", aliases: ["agent-native-plans"] },
      auth: {
        mode: "oauth",
        setup:
          "The marketplace plugin uses hosted Agent-Native Plans by default. To choose local-files or self-hosted mode, install with the Agent-Native CLI. Authenticate only for hosted/account-backed sharing.",
      },
      surfaces: [
        {
          id: "visual-plan",
          action: "create-visual-plan",
          path: "/plans",
          description:
            "Create a rich interactive visual plan instead of a plain-text plan, with diagrams, file maps, annotated code, questions, and optional UI/prototype review.",
        },
        {
          id: "visual-recap",
          action: "create-visual-recap",
          path: "/plans",
          description:
            "Create an interactive visual recap from a PR, commit, branch, or git diff so reviewers see the shape of the change before raw diff review.",
        },
        {
          id: "visualize-repo",
          path: "/local-plans",
          description:
            "Open a local, repo-backed visual documentation workspace for APIs, components, models, flows, comments, and coding-agent handoff.",
        },
      ],
      skills: [
        {
          path: "skills/visual-plan",
          visibility: "exported",
          exportAs: "visual-plan",
        },
        {
          path: "skills/visual-recap",
          visibility: "exported",
          exportAs: "visual-recap",
        },
        {
          path: "skills/visualize-repo",
          visibility: "exported",
          exportAs: "visualize-repo",
        },
      ],
      hostAdapters: [
        "codex-plugin",
        "claude-marketplace",
        "vercel-skills",
        "plain-skill",
        "claude-skill",
        "chatgpt-mcp",
        "generic-mcp",
      ],
    }),
    skillMarkdown: VISUAL_PLANS_SKILL_MD,
  },
  "context-xray": {
    skillName: "context-xray",
    localOnly: true,
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "context-xray",
      displayName: "Context X-Ray",
      description:
        "Visualize local Codex and Claude Code context usage with warnings and optimization tips.",
      hosted: {
        url: "https://context-xray.agent-native.com",
        mcpUrl: "https://context-xray.agent-native.com/mcp",
      },
      mcp: { serverName: "agent-native-context-xray" },
      auth: { mode: "none" },
      surfaces: [
        {
          id: "context-xray-report",
          path: "/",
        },
      ],
      skills: [
        {
          path: "skills/context-xray",
          visibility: "exported",
          exportAs: "context-xray",
        },
      ],
      hostAdapters: ["plain-skill", "claude-skill"],
    }),
    skillMarkdown: CONTEXT_XRAY_SKILL_MD,
  },
  "turn-into-app": {
    skillName: "turn-into-app",
    extraFiles: {
      "turn-into-app": {
        "references/attachments.md": TURN_INTO_APP_ATTACHMENTS_REFERENCE_MD,
        "references/fresh-project.md": TURN_INTO_APP_FRESH_PROJECT_REFERENCE_MD,
        "references/spreadsheet-source.md":
          TURN_INTO_APP_SPREADSHEET_SOURCE_REFERENCE_MD,
        "references/local-run-and-deploy.md":
          TURN_INTO_APP_LOCAL_RUN_AND_DEPLOY_REFERENCE_MD,
        "references/review-loop.md": TURN_INTO_APP_REVIEW_LOOP_REFERENCE_MD,
        "references/source-brief.md": TURN_INTO_APP_SOURCE_BRIEF_REFERENCE_MD,
        "references/ui-archetypes.md": TURN_INTO_APP_UI_ARCHETYPES_REFERENCE_MD,
        "references/ui-direction.md": TURN_INTO_APP_UI_DIRECTION_REFERENCE_MD,
        "references/ui-palettes.md": TURN_INTO_APP_UI_PALETTES_REFERENCE_MD,
        "references/where-it-runs.md": TURN_INTO_APP_WHERE_IT_RUNS_REFERENCE_MD,
        "agents/openai.yaml": TURN_INTO_APP_OPENAI_YAML,
      },
    },
    manifest: normalizeAppSkillManifest({
      schemaVersion: 1,
      id: "turn-into-app",
      displayName: "Turn Into App",
      description:
        "Turn a thread, skill, spreadsheet, or Claude/ChatGPT project into a visual Agent-Native app. Local code agents build, run, and screenshot-review it; Claude and ChatGPT on the web hand a bounded source brief to Builder through Dispatch.",
      hosted: {
        url: "https://dispatch.agent-native.com",
        mcpUrl: "https://dispatch.agent-native.com/mcp",
      },
      mcp: { serverName: "agent-native-dispatch" },
      auth: {
        mode: "oauth",
        setup:
          "Authenticate the Dispatch MCP connector in the host app, then grant the connector access to the workspace apps it should be able to inspect or scaffold. Dispatch provisions or reuses the Builder project server-side through the Builder Projects API; no separate Builder CMS MCP or shared secret is required.",
      },
      surfaces: [
        {
          id: "workspace-app-creation",
          action: "start-workspace-app-creation",
          path: "/new-app",
        },
      ],
      skills: [
        {
          path: "skills/turn-into-app",
          visibility: "both",
          exportAs: "turn-into-app",
        },
      ],
      hostAdapters: [
        "codex-plugin",
        "claude-marketplace",
        "vercel-skills",
        "plain-skill",
        "claude-skill",
        "chatgpt-mcp",
        "generic-mcp",
      ],
    }),
    skillMarkdown: TURN_INTO_APP_SKILL_MD,
  },
} satisfies Record<
  string,
  {
    manifest: AppSkillManifest;
    skillMarkdown: string;
    skillName: string;
    extraSkills?: Record<string, string>;
    extraFiles?: Record<string, Record<string, string>>;
    localOnly?: boolean;
    screenMemoryMcp?: boolean;
  }
>;

type BuiltInAppSkillId = keyof typeof BUILT_IN_APP_SKILLS;
type ModeAwareAppSkillId = "visual-plans" | "content";

export const AGENT_NATIVE_SKILL_METADATA_FILE = "agent-native-skill.json";

const BUILT_IN_APP_SKILL_ALIASES = {
  an: "agent-native",
  "agent-native": "agent-native",
  "agent-native-apps": "agent-native",
  dispatch: "agent-native",
  "dispatch-mcp": "agent-native",
  assets: "assets",
  asset: "assets",
  "asset-generation": "assets",
  images: "assets",
  image: "assets",
  "image-generation": "assets",
  "agent-native-assets": "assets",
  "agent-native-images": "assets",
  content: "content",
  docs: "content",
  documents: "content",
  "local-content": "content",
  "content-local-files": "content",
  "agent-native-content": "content",
  rewind: "rewind",
  "screen-memory": "rewind",
  "clips-rewind": "rewind",
  "agent-native-rewind": "rewind",
  design: "design",
  "ui-design": "design",
  "ux-design": "design",
  "design-exploration": "design",
  "visual-edit": "design",
  "local-visual-edit": "design",
  "design-visual-edit": "design",
  remix: "design",
  "design-remix": "design",
  "ux-exploration": "design",
  "agent-native-design": "design",
  "agent-native-design-exploration": "design",
  "visual-plans": "visual-plans",
  "visual-plan": "visual-plans",
  "visual-recap": "visual-plans",
  "visual-recaps": "visual-plans",
  "visualize-repo": "visual-plans",
  visualize: "visual-plans",
  "repo-visualizer": "visual-plans",
  "visual-docs": "visual-plans",
  "code-review-recap": "visual-plans",
  "code-review-recaps": "visual-plans",
  "html-plan": "visual-plans",
  "plan-mode": "visual-plans",
  plannotate: "visual-plans",
  plannotator: "visual-plans",
  "agent-native-visual-plans": "visual-plans",
  "context-xray": "context-xray",
  "local-context-xray": "context-xray",
  xray: "context-xray",
  "context-window": "context-xray",
  "context-usage": "context-xray",
  "agent-native-context-xray": "context-xray",
  "turn-into-app": "turn-into-app",
  "turn-into-an-app": "turn-into-app",
  "app-from-workflow": "turn-into-app",
  "agent-native-turn-into-app": "turn-into-app",
} satisfies Record<string, BuiltInAppSkillId>;

const BUILT_IN_APP_SKILL_DISPLAY_ALIASES = {
  "agent-native": ["an", "agent-native-apps", "dispatch", "dispatch-mcp"],
  assets: ["images", "image-generation", "agent-native-images"],
  content: [
    "docs",
    "documents",
    "local-content",
    "content-local-files",
    "agent-native-content",
  ],
  rewind: ["screen-memory", "clips-rewind", "agent-native-rewind"],
  design: [
    "design-exploration",
    "visual-edit",
    "local-visual-edit",
    "remix",
    "ux-exploration",
    "agent-native-design-exploration",
  ],
  "visual-plans": [
    "visual-plan",
    "visual-recap",
    "visualize-repo",
    "code-review-recap",
    "html-plan",
    "plannotate",
  ],
  "context-xray": ["xray", "context-window", "context-usage"],
  "turn-into-app": [
    "turn-into-an-app",
    "app-from-workflow",
    "agent-native-turn-into-app",
  ],
} satisfies Record<BuiltInAppSkillId, string[]>;

const CLIENT_LABELS: Record<ClientId, string> = {
  "claude-code": "Claude Code",
  "claude-code-cli": "Claude Code CLI",
  codex: "Codex",
  cowork: "Claude Cowork",
  cursor: "Cursor",
  opencode: "OpenCode",
  "github-copilot": "GitHub Copilot / VS Code",
};

const CLIENT_HINTS: Record<ClientId, string> = {
  "claude-code": ".mcp.json or ~/.claude.json",
  "claude-code-cli": ".mcp.json or ~/.claude.json",
  codex: "$CODEX_HOME/config.toml or ~/.codex/config.toml",
  cowork: "~/.cowork/mcp.json",
  cursor: ".cursor/mcp.json or ~/.cursor/mcp.json",
  opencode: "opencode.json or ~/.config/opencode/opencode.json",
  "github-copilot": ".vscode/mcp.json or VS Code user mcp.json",
};

type SkillInstructionClientId = ClientId | "pi";

const SKILLS_CLIENTS: ClientId[] = [
  "claude-code",
  "codex",
  "cowork",
  "cursor",
  "opencode",
  "github-copilot",
];
const SKILL_INSTRUCTION_CLIENTS: SkillInstructionClientId[] = [
  "codex",
  "claude-code",
  "pi",
];
const SKILL_INSTRUCTION_PROMPT_CLIENTS: SkillInstructionClientId[] = [
  "codex",
  "claude-code",
];
const SHARED_AGENTS_READER_CLIENTS = new Set<SkillInstructionClientId>([
  "cursor",
  "opencode",
  "github-copilot",
  "cowork",
]);
const SKILL_INSTRUCTION_CLIENT_LABELS: Record<
  SkillInstructionClientId,
  string
> = {
  "claude-code": "Claude Code",
  "claude-code-cli": "Claude Code",
  codex: "Shared .agents skills",
  cowork: "MCP only",
  cursor: "Cursor",
  opencode: "OpenCode",
  "github-copilot": "GitHub Copilot",
  pi: "Pi",
};
const SKILL_INSTRUCTION_CLIENT_HINTS: Record<SkillInstructionClientId, string> =
  {
    "claude-code":
      "Also write Claude Code's native .claude/skills and commands files.",
    "claude-code-cli":
      "Also write Claude Code's native .claude/skills and commands files.",
    codex:
      "Project scope writes .agents skills/commands for Codex, Pi, Cursor, OpenCode, Copilot, and similar agents; user scope writes Codex's ~/.codex skills/commands.",
    cowork: "MCP only",
    cursor: "Uses shared project .agents skills and commands.",
    opencode: "Uses shared project .agents skills and commands.",
    "github-copilot": "Uses shared project .agents skills and commands.",
    pi: "Project scope writes .agents/skills plus .pi/prompts; user scope writes ~/.agents/skills plus ~/.pi/agent/prompts.",
  };

type SkillsCommand = "list" | "add" | "status" | "update" | "help";
type PlanInstallMode = "hosted" | "local-files" | "self-hosted";

export interface ParsedSkillsArgs {
  command: SkillsCommand;
  target?: string;
  baseDir?: string;
  client: string;
  clientExplicit: boolean;
  clients?: SkillInstructionClientId[];
  plainSkillNames?: string[];
  scope: string;
  scopeExplicit: boolean;
  yes: boolean;
  dryRun: boolean;
  printJson: boolean;
  instructions: boolean;
  mcp: boolean;
  connect: boolean;
  mcpUrl?: string;
  planMode?: PlanInstallMode;
  withGithubAction?: boolean;
  githubActionResolved?: boolean;
  updateInstructions?: boolean;
  force?: boolean;
}

export interface SkillsAddResult {
  id: string;
  displayName: string;
  instructionSource?: string;
  skillNames: string[];
  skillsAgents: string[];
  mcpUrl: string;
  mcpClients: ClientId[];
  dryRun: boolean;
  commands: string[];
  local?: boolean;
  scriptPath?: string;
  written?: string[];
  connected?: boolean;
  connectCommand?: string;
  githubActionPath?: string;
  githubActionExisted?: boolean;
  githubActionSuggestedCommand?: string;
  localManifestPath?: string;
  planMode?: PlanInstallMode;
}

interface SkillInstallMetadata {
  schemaVersion: 1;
  source: "agent-native";
  appSkillId: string;
  displayName: string;
  skillName: string;
  contentHash: string;
  mcpUrl: string;
  installedAt: string;
  installCommand: string;
  updateCommand: string;
  planMode?: PlanInstallMode;
}

interface SkillFolderBundle {
  appSkillId: BuiltInAppSkillId;
  displayName: string;
  skillName: string;
  mcpUrl: string;
  files: Record<string, string>;
  contentHash: string;
  planMode?: PlanInstallMode;
}

interface SkillInstallState {
  appSkillId: BuiltInAppSkillId;
  displayName: string;
  skillName: string;
  path: string;
  root: string;
  scope: "project" | "user";
  client: string;
  latestHash: string;
  installedHash: string | null;
  metadataHash?: string;
  planMode?: PlanInstallMode;
  mcpUrl?: string;
  current: boolean;
  managed: boolean;
}

interface ScaffoldGuidanceState {
  kind: "workspace-core" | "standalone";
  displayName: string;
  templateName:
    | "workspace-core"
    | "headless"
    | "default"
    | "chat"
    | "builder-code-starter";
  path: string;
  sourcePath: string;
  additionalSourcePaths?: string[];
  allowedSkills: readonly string[];
  projectRoot: string;
  workspaceRoot?: string;
  sharedPackageDir?: string;
  current: boolean;
  skillCount: number;
}

interface SkillInstallTarget {
  id: string;
  displayName: string;
  loaded: LoadedAppSkillManifest;
  skillNames: string[];
  modeAwareId?: ModeAwareAppSkillId;
  materializeInstructions(outDir: string): string;
  cleanup?: () => void;
}

interface RunCommandOptions {
  stdio?: "inherit" | "stderr" | "silent";
}

export type SkillsCatalogMode = "agent-native" | "all";

export interface PublicSkillCatalogEntry {
  name: string;
  description?: string;
  installerGroup?: string;
}

interface ConnectSpinner {
  start(message?: string): void;
  clear(): void;
}

export interface RunSkillsOptions {
  baseDir?: string;
  catalogMode?: SkillsCatalogMode;
  publicSkillSource?: string;
  /** The public catalog came from somewhere other than BuilderIO/skills. */
  customPublicSkillSource?: boolean;
  publicSkillEntries?: PublicSkillCatalogEntry[];
  hiddenBuiltInSkillTargets?: string[];
  isInteractive?: () => boolean;
  log?: (message: string) => void;
  connectLog?: (message: string) => void;
  createConnectSpinner?: () => ConnectSpinner | undefined;
  promptClients?: (
    context: SkillsClientPromptContext,
  ) => Promise<SkillInstructionClientId[] | null>;
  promptSkills?: (
    context: SkillsTargetPromptContext,
  ) => Promise<string[] | null>;
  promptGithubAction?: (
    context: SkillsGithubActionPromptContext,
  ) => Promise<boolean | null>;
  promptScope?: (
    context: SkillsScopePromptContext,
  ) => Promise<"project" | "user" | null>;
  promptPlanMode?: (
    context: SkillsPlanModePromptContext,
  ) => Promise<PlanInstallMode | null>;
  promptPlanMcpUrl?: () => Promise<string | null>;
  promptUpdateInstructions?: () => Promise<boolean | null>;
  runCommand?: (
    cmd: string,
    args: string[],
    options?: RunCommandOptions,
  ) => Promise<number>;
  runConnect?: (args: string[]) => Promise<void>;
  listenForSignInSkip?: (skip: () => void) => () => void;
  detectInstalledClients?: (candidates: readonly ClientId[]) => ClientId[];
  installScreenMemory?: typeof installScreenMemoryForClient;
  telemetry?: CliTelemetry;
}

interface SkillsClientPromptContext {
  initialClients: SkillInstructionClientId[];
  options: Array<{
    value: SkillInstructionClientId;
    label: string;
    hint: string;
  }>;
  installsMcp: boolean;
}

interface SkillsTargetPromptContext {
  message?: string;
  initialTargets: string[];
  required?: boolean;
  options: Array<{ value: string; label: string; hint: string }>;
}

interface SkillsGithubActionPromptContext {
  workflowPath: string;
  setupCommand: string;
  docsUrl: string;
}

interface SkillsScopePromptContext {
  initialScope: "project" | "user";
}

interface SkillsPlanModePromptContext {
  initialMode: PlanInstallMode;
}

function normalizeKnownSkillTarget(
  value: string | undefined,
): BuiltInAppSkillId | undefined {
  const key = value?.trim().toLowerCase();
  if (!key || !Object.hasOwn(BUILT_IN_APP_SKILL_ALIASES, key)) {
    return undefined;
  }
  return BUILT_IN_APP_SKILL_ALIASES[
    key as keyof typeof BUILT_IN_APP_SKILL_ALIASES
  ];
}

function isKnownSkill(value: string | undefined): boolean {
  return Boolean(normalizeKnownSkillTarget(value));
}

function explicitlyTargetsRewind(parsed: ParsedSkillsArgs): boolean {
  return (
    normalizeKnownSkillTarget(parsed.target ?? "assets") === "rewind" ||
    Boolean(
      parsed.plainSkillNames?.some(
        (skillName) => normalizeKnownSkillTarget(skillName) === "rewind",
      ),
    )
  );
}

const REWIND_MISSING_STORE_ERROR =
  "No local Clips Screen Memory store was found. Clips Desktop is required for Rewind. Download and launch the signed app from https://clips.agent-native.com/download, turn Rewind on, then run the setup again. Clips Desktop was not installed or enabled automatically.";

function preflightRewindStore(parsed: ParsedSkillsArgs): string | undefined {
  if (parsed.command !== "add" || !explicitlyTargetsRewind(parsed))
    return undefined;
  if (!parsed.mcp) {
    throw new Error(
      "Rewind requires the local Clips Screen Memory MCP and cannot be installed with --no-mcp.",
    );
  }
  if (parsed.mcpUrl) {
    throw new Error(
      "Rewind uses the local Clips Screen Memory MCP and does not accept --mcp-url.",
    );
  }
  if (parsed.dryRun) return undefined;
  const screenMemoryDir = resolveScreenMemoryStoreDir();
  if (!screenMemoryDir) throw new Error(REWIND_MISSING_STORE_ERROR);
  return screenMemoryDir;
}

function preflightResolvedRewindTargets(
  parsed: ParsedSkillsArgs,
  targets: string[],
): void {
  preflightRewindStore({
    ...parsed,
    target: undefined,
    plainSkillNames: [...(parsed.plainSkillNames ?? []), ...targets],
  });
}

function isLocalOnlyBuiltInSkill(
  entry: (typeof BUILT_IN_APP_SKILLS)[BuiltInAppSkillId] | null | undefined,
): entry is (typeof BUILT_IN_APP_SKILLS)[BuiltInAppSkillId] & {
  localOnly: true;
} {
  return Boolean(entry && "localOnly" in entry && entry.localOnly);
}

function isScreenMemoryMcpBuiltInSkill(
  entry: (typeof BUILT_IN_APP_SKILLS)[BuiltInAppSkillId] | null | undefined,
): boolean {
  return Boolean(entry && "screenMemoryMcp" in entry && entry.screenMemoryMcp);
}

function targetSupportsInstallMode(
  targetId: string | undefined,
): targetId is ModeAwareAppSkillId {
  return targetId === "visual-plans" || targetId === "content";
}

function localFilesModeSkipsMcp(
  targetId: string | undefined,
  mode: PlanInstallMode | undefined,
): boolean {
  return mode === "local-files" && targetSupportsInstallMode(targetId);
}

function builtInExtraSkills(
  entry: (typeof BUILT_IN_APP_SKILLS)[BuiltInAppSkillId],
): Record<string, string> {
  return "extraSkills" in entry && entry.extraSkills ? entry.extraSkills : {};
}

function builtInExtraFiles(
  entry: (typeof BUILT_IN_APP_SKILLS)[BuiltInAppSkillId],
): Record<string, Record<string, string>> {
  return "extraFiles" in entry && entry.extraFiles ? entry.extraFiles : {};
}

function builtInSkillNames(
  entry: (typeof BUILT_IN_APP_SKILLS)[BuiltInAppSkillId],
): string[] {
  return [entry.skillName, ...Object.keys(builtInExtraSkills(entry))];
}

function builtInOnlySkillNames(target: string): string[] | undefined {
  const normalized = target.trim().toLowerCase();
  if (normalized === "visual-plan") return ["visual-plan"];
  if (normalized === "visual-recap" || normalized === "visual-recaps") {
    return ["visual-recap"];
  }
  if (
    normalized === "visualize-repo" ||
    normalized === "visualize" ||
    normalized === "repo-visualizer" ||
    normalized === "visual-docs"
  ) {
    return ["visualize-repo"];
  }
  if (
    normalized === "design-exploration" ||
    normalized === "agent-native-design-exploration"
  ) {
    return ["design-exploration"];
  }
  if (
    normalized === "visual-edit" ||
    normalized === "local-visual-edit" ||
    normalized === "design-visual-edit"
  ) {
    return ["visual-edit"];
  }
  if (normalized === "remix" || normalized === "design-remix") {
    return ["remix"];
  }
  return undefined;
}

function stableSkillHash(files: Record<string, string>): string {
  const hash = createHash("sha256");
  for (const rel of Object.keys(files).sort()) {
    if (rel === AGENT_NATIVE_SKILL_METADATA_FILE) continue;
    hash.update(rel);
    hash.update("\0");
    hash.update(files[rel]);
    hash.update("\0");
  }
  return hash.digest("hex").slice(0, 16);
}

function insertAfterFrontmatter(markdown: string, block: string): string {
  if (!block.trim()) return markdown;
  const match = markdown.match(/^---\n[\s\S]*?\n---\n/);
  if (!match) return `${block}\n\n${markdown}`;
  return `${match[0]}\n${block.trim()}\n\n${markdown.slice(match[0].length)}`;
}

function planModeInstructionBlock(input: {
  mode: PlanInstallMode | undefined;
  mcpUrl?: string;
}): string {
  if (input.mode === "local-files") {
    return `## Installed Mode

Default storage for this installation: local files. Create and update plans and
recaps as MDX folders under \`plans/<slug>/\` when they should be checked in, or
under a repo-ignored/temp folder when they should stay private scratch. Before
authoring structured MDX, run
\`npx @agent-native/core@latest plan blocks --out plan-blocks.md\` and read the
no-auth block catalog; it sends no plan content. Then run
\`npx @agent-native/core@latest plan local check --dir plans/<slug>\`, then
\`npx @agent-native/core@latest plan local serve --dir plans/<slug> --kind plan|recap --open\`,
and report the local bridge URL from stdout or \`plans/<slug>/.plan-url\`. Treat
\`.plan-url\` as a local token file and do not commit it. It opens the hosted Plan
UI but reads from the localhost bridge on this machine, so it is not shareable
across machines. On macOS, use Chrome/Chromium if Safari blocks the localhost
bridge; run \`plan local verify --dir plans/<slug> --kind plan|recap\` for
headless diagnostics. No sharing, all local. Use a hosted or self-hosted Plan MCP
connector only if the user explicitly asks to publish or share.`;
  }
  if (input.mode === "self-hosted") {
    return `## Installed Mode

Default storage for this installation: the configured self-hosted/custom Plan
app${input.mcpUrl ? ` at \`${input.mcpUrl}\`` : ""}. Use that Plan MCP connector
for plans and recaps instead of assuming \`https://plan.agent-native.com\`.`;
  }
  return "";
}

function contentModeInstructionBlock(input: {
  mode: PlanInstallMode | undefined;
  mcpUrl?: string;
}): string {
  if (input.mode === "local-files") {
    return `## Installed Mode

Default storage for this installation is Content's SQL database. This repo's
\`agent-native.json\` declares \`docs/\`, \`blog/\`, \`content/\`, and
\`resources/\` as local-folder sources with opaque connection ids; it does not
select a separate application mode. A trusted local Content app or Agent-Native
Desktop bridge imports those files into their workspace's canonical Files
database, after which normal Content document actions read and edit the SQL-backed
pages. Use \`sync-manifest-local-folder-source\` with each root's generated
connection id, or launch \`agent-native content local-files <target>\`, to connect
and pull it. The hosted Content app cannot read private repo files by itself.`;
  }
  if (input.mode === "self-hosted") {
    return `## Installed Mode

Default storage for this installation: the configured self-hosted/custom Content
app${input.mcpUrl ? ` at \`${input.mcpUrl}\`` : ""}. Use that Content MCP
connector instead of assuming \`https://content.agent-native.com\`.`;
  }
  return "";
}

function applyInstallModeToSkillMarkdown(
  markdown: string,
  input: {
    appSkillId: BuiltInAppSkillId;
    mode?: PlanInstallMode;
    mcpUrl?: string;
  },
): string {
  let block = "";
  if (input.appSkillId === "visual-plans") {
    block = planModeInstructionBlock({
      mode: input.mode,
      mcpUrl: input.mcpUrl,
    });
  } else if (input.appSkillId === "content") {
    block = contentModeInstructionBlock({
      mode: input.mode,
      mcpUrl: input.mcpUrl,
    });
  }
  return insertAfterFrontmatter(markdown, block);
}

function skillFilesForBuiltIn(
  appSkillId: BuiltInAppSkillId,
  options: { planMode?: PlanInstallMode; mcpUrl?: string } = {},
): Record<string, SkillFolderBundle> {
  const entry = BUILT_IN_APP_SKILLS[appSkillId];
  if (
    appSkillId === "visual-plans" &&
    (!builtInExtraSkills(entry)["visual-recap"]?.trim() ||
      !builtInExtraFiles(entry)["visual-plan"]?.[
        "references/connection.md"
      ]?.trim() ||
      !builtInExtraFiles(entry)["visual-recap"]?.[
        "references/connection.md"
      ]?.trim())
  ) {
    throw new Error(
      "The visual-plan skill bundle is missing required skill or connection reference content.",
    );
  }
  const skills: Record<string, string> = {
    [entry.skillName]: applyInstallModeToSkillMarkdown(entry.skillMarkdown, {
      appSkillId,
      mode: options.planMode,
      mcpUrl: options.mcpUrl,
    }),
    ...builtInExtraSkills(entry),
  };
  for (const [skillName, skillMarkdown] of Object.entries(
    builtInExtraSkills(entry),
  )) {
    skills[skillName] = applyInstallModeToSkillMarkdown(skillMarkdown, {
      appSkillId,
      mode: options.planMode,
      mcpUrl: options.mcpUrl,
    });
  }
  const extraFiles = builtInExtraFiles(entry);
  const out: Record<string, SkillFolderBundle> = {};
  for (const [skillName, skillMarkdown] of Object.entries(skills)) {
    const files = {
      "SKILL.md": skillMarkdown,
      ...(extraFiles[skillName] ?? {}),
    };
    out[skillName] = {
      appSkillId,
      displayName: entry.manifest.displayName,
      skillName,
      mcpUrl:
        isLocalOnlyBuiltInSkill(entry) ||
        isScreenMemoryMcpBuiltInSkill(entry) ||
        localFilesModeSkipsMcp(appSkillId, options.planMode)
          ? ""
          : (options.mcpUrl ?? entry.manifest.hosted.mcpUrl),
      files,
      contentHash: stableSkillHash(files),
      planMode: options.planMode,
    };
  }
  return out;
}

function latestSkillBundlesForTargets(
  appSkillIds: BuiltInAppSkillId[],
): Record<string, SkillFolderBundle> {
  const out: Record<string, SkillFolderBundle> = {};
  for (const appSkillId of appSkillIds) {
    Object.assign(out, skillFilesForBuiltIn(appSkillId));
  }
  return out;
}

function writeSkillFolder(
  dir: string,
  bundle: SkillFolderBundle,
  installedAt = new Date().toISOString(),
): void {
  const parent = path.dirname(dir);
  const tempDir = path.join(
    parent,
    `.${path.basename(dir)}.${process.pid}.${Date.now()}.tmp`,
  );
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
    fs.mkdirSync(tempDir, { recursive: true });
    for (const [rel, content] of Object.entries(bundle.files)) {
      const target = path.join(tempDir, rel);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, content, "utf-8");
    }
    const metadata: SkillInstallMetadata = {
      schemaVersion: 1,
      source: "agent-native",
      appSkillId: bundle.appSkillId,
      displayName: bundle.displayName,
      skillName: bundle.skillName,
      contentHash: bundle.contentHash,
      mcpUrl: bundle.mcpUrl,
      installedAt,
      installCommand: `npx @agent-native/core@latest skills add ${bundle.skillName}`,
      updateCommand: `npx @agent-native/core@latest skills update ${bundle.skillName}`,
      ...(bundle.planMode ? { planMode: bundle.planMode } : {}),
    };
    fs.writeFileSync(
      path.join(tempDir, AGENT_NATIVE_SKILL_METADATA_FILE),
      `${JSON.stringify(metadata, null, 2)}\n`,
      "utf-8",
    );
    assertSkillFolderIsNotSymlink(dir);
    fs.rmSync(dir, { recursive: true, force: true });
    fs.renameSync(tempDir, dir);
  } catch (error: any) {
    try {
      fs.rmSync(tempDir, { recursive: true, force: true });
    } catch {}
    throw new Error(
      `Cannot write Agent-Native skill folder ${dir}: ${error?.message ?? error}`,
      { cause: error },
    );
  }
}

function assertSkillFolderIsNotSymlink(dir: string): void {
  let stat: fs.Stats;
  try {
    stat = fs.lstatSync(dir);
  } catch (error: any) {
    if (error?.code === "ENOENT") return;
    throw error;
  }
  if (stat.isSymbolicLink()) {
    throw new Error(
      `Refusing to replace symlinked Agent-Native skill folder ${dir}. Update the linked source or remove the symlink before installing.`,
    );
  }
}

function isJsonRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value && typeof value === "object" && !Array.isArray(value));
}

function defaultContentLocalFilesAppConfig() {
  return {
    mode: "local-files",
    roots: [
      {
        name: "Docs",
        path: "docs",
        kind: "docs",
        extensions: [".md", ".mdx"],
      },
      {
        name: "Blog",
        path: "blog",
        kind: "blog",
        extensions: [".md", ".mdx"],
      },
      {
        name: "Content",
        path: "content",
        kind: "content",
        extensions: [".md", ".mdx"],
      },
      {
        name: "Resources",
        path: "resources",
        kind: "resources",
        extensions: [".md", ".mdx"],
      },
    ],
    components: "components",
    extensions: "extensions",
    hide: ["**/_*.md", "**/_*.mdx"],
  };
}

function contentLocalFilesManifestPath(baseDir: string): string {
  return path.join(baseDir, "agent-native.json");
}

function shouldWriteContentLocalFilesManifest(
  targetId: string | undefined,
  mode: PlanInstallMode | undefined,
): boolean {
  return targetId === "content" && mode === "local-files";
}

function contentLocalFolderConnectionId(baseDir: string, rootPath: string) {
  const absoluteRootPath = path.resolve(baseDir, rootPath);
  let canonicalRootPath = absoluteRootPath;
  try {
    canonicalRootPath = fs.realpathSync(absoluteRootPath);
  } catch (error: any) {
    if (error?.code !== "ENOENT") throw error;
  }
  return `local-folder:${createHash("sha256")
    .update(canonicalRootPath)
    .digest("base64url")
    .slice(0, 24)}`;
}

function mergeContentLocalFilesManifest(
  existing: unknown,
  baseDir: string,
): Record<string, unknown> {
  const manifest = isJsonRecord(existing) ? { ...existing } : {};
  if (manifest.version === undefined) manifest.version = 1;

  const apps = isJsonRecord(manifest.apps) ? { ...manifest.apps } : {};
  const contentApp = isJsonRecord(apps.content) ? { ...apps.content } : {};
  const defaults = defaultContentLocalFilesAppConfig();
  const roots =
    Array.isArray(contentApp.roots) && contentApp.roots.length > 0
      ? contentApp.roots
      : defaults.roots;
  contentApp.roots = roots.map((root: unknown) => {
    if (!isJsonRecord(root) || typeof root.path !== "string") return root;
    const source = isJsonRecord(root.source) ? root.source : {};
    return {
      ...root,
      source: {
        ...source,
        type: "local-folder",
        connectionId:
          typeof source.connectionId === "string" && source.connectionId
            ? source.connectionId
            : contentLocalFolderConnectionId(baseDir, root.path),
        truthPolicy:
          typeof source.truthPolicy === "string"
            ? source.truthPolicy
            : "source_primary",
      },
    };
  });
  delete contentApp.mode;
  if (contentApp.components === undefined) {
    contentApp.components = defaults.components;
  }
  if (contentApp.extensions === undefined) {
    contentApp.extensions = defaults.extensions;
  }
  if (!Array.isArray(contentApp.hide) || contentApp.hide.length === 0) {
    contentApp.hide = defaults.hide;
  }
  apps.content = contentApp;
  manifest.apps = apps;
  return manifest;
}

function writeContentLocalFilesManifest(
  baseDir: string,
  options: { dryRun?: boolean } = {},
): string {
  const manifestPath = contentLocalFilesManifestPath(baseDir);
  let existing: unknown = {};
  if (fs.existsSync(manifestPath)) {
    try {
      existing = JSON.parse(fs.readFileSync(manifestPath, "utf-8"));
    } catch (error: any) {
      throw new Error(
        `Could not parse ${manifestPath}: ${error?.message ?? error}`,
      );
    }
  }
  const manifest = mergeContentLocalFilesManifest(existing, baseDir);
  if (!options.dryRun) {
    fs.writeFileSync(
      manifestPath,
      `${JSON.stringify(manifest, null, 2)}\n`,
      "utf-8",
    );
  }
  return manifestPath;
}

function builtInSkillsRootForAgent(
  agent: string,
  scope: "project" | "user",
  baseDir: string,
): string {
  const home = homeDir() ?? baseDir;
  if (scope === "project") {
    if (agent === "claude-code" || agent === "claude-code-cli") {
      return path.join(baseDir, ".claude", "skills");
    }
    return path.join(baseDir, ".agents", "skills");
  }
  if (agent === "codex") {
    return process.env.CODEX_HOME
      ? path.join(process.env.CODEX_HOME, "skills")
      : path.join(home, ".codex", "skills");
  }
  if (agent === "pi") {
    return path.join(home, ".agents", "skills");
  }
  if (
    agent === "cursor" ||
    agent === "opencode" ||
    agent === "github-copilot"
  ) {
    return path.join(home, ".agents", "skills");
  }
  return path.join(home, ".claude", "skills");
}

export function builtInCommandsRootForAgent(
  agent: string,
  scope: "project" | "user",
  baseDir: string,
): string {
  const home = homeDir() ?? baseDir;
  if (scope === "project") {
    if (agent === "codex") return path.join(baseDir, ".agents", "commands");
    if (agent === "pi") return path.join(baseDir, ".pi", "prompts");
    return path.join(baseDir, ".claude", "commands");
  }
  if (agent === "codex") {
    return process.env.CODEX_HOME
      ? path.join(process.env.CODEX_HOME, "commands")
      : path.join(home, ".codex", "commands");
  }
  if (agent === "pi") {
    const piHome =
      process.env.PI_CODING_AGENT_DIR || path.join(home, ".pi", "agent");
    return path.join(piHome, "prompts");
  }
  return path.join(home, ".claude", "commands");
}

function slashCommandsForBuiltInSkill(
  skillName: string,
): readonly (readonly [name: string, content: string])[] {
  if (skillName === "an") return Object.entries(AN_COMMANDS);
  const command = slashCommandForBuiltInSkill(skillName);
  return command ? [[skillName, command]] : [];
}

function slashCommandForBuiltInSkill(skillName: string): string | null {
  if (skillName === "visual-plan") {
    return `---
description: Create an interactive Agent-Native visual plan for the current task.
argument-hint: [optional request or scope]
---

Use the visual-plan skill for this task. Treat any arguments as the user's
requested plan scope or focus:

$ARGUMENTS
`;
  }
  if (skillName === "visual-recap") {
    return `---
description: Create an interactive Agent-Native visual recap for a PR, branch, commit, or diff.
argument-hint: [PR, branch, commit, diff, or scope]
---

Use the visual-recap skill. Treat any arguments as the recap target or focus:

$ARGUMENTS
`;
  }
  if (skillName === "visualize-repo") {
    return `---
description: Open or create a local Agent-Native visual docs workspace for this repo.
argument-hint: [optional targets or focus]
---

Use the visualize-repo skill. Treat any arguments as source targets, repo areas,
or review focus:

$ARGUMENTS
`;
  }
  return null;
}

type BuiltInInstructionInstallInput = {
  appSkillId: BuiltInAppSkillId;
  onlySkillNames?: string[];
  skillsAgents: string[];
  scope: "project" | "user";
  baseDir: string;
  dryRun?: boolean;
  planMode?: PlanInstallMode;
  mcpUrl?: string;
};

function builtInInstructionPaths(
  input: BuiltInInstructionInstallInput,
): string[] {
  const bundles = Object.values(
    skillFilesForBuiltIn(input.appSkillId, {
      planMode: input.planMode,
      mcpUrl: input.mcpUrl,
    }),
  ).filter(
    (bundle) =>
      !input.onlySkillNames || input.onlySkillNames.includes(bundle.skillName),
  );
  const written: string[] = [];
  for (const agent of input.skillsAgents) {
    const root = builtInSkillsRootForAgent(agent, input.scope, input.baseDir);
    const commandsRoot = builtInCommandsRootForAgent(
      agent,
      input.scope,
      input.baseDir,
    );
    for (const bundle of bundles) {
      const dir = path.join(root, bundle.skillName);
      written.push(dir);
      for (const [name] of slashCommandsForBuiltInSkill(bundle.skillName)) {
        written.push(path.join(commandsRoot, `${name}.md`));
      }
    }
  }
  return written;
}

function installBuiltInInstructions(
  input: BuiltInInstructionInstallInput,
): string[] {
  const bundles = Object.values(
    skillFilesForBuiltIn(input.appSkillId, {
      planMode: input.planMode,
      mcpUrl: input.mcpUrl,
    }),
  ).filter(
    (bundle) =>
      !input.onlySkillNames || input.onlySkillNames.includes(bundle.skillName),
  );
  const written = builtInInstructionPaths(input);
  if (input.dryRun) return written;

  for (const agent of input.skillsAgents) {
    const root = builtInSkillsRootForAgent(agent, input.scope, input.baseDir);
    const commandsRoot = builtInCommandsRootForAgent(
      agent,
      input.scope,
      input.baseDir,
    );
    for (const bundle of bundles) {
      writeSkillFolder(path.join(root, bundle.skillName), bundle);
      for (const [name, command] of slashCommandsForBuiltInSkill(
        bundle.skillName,
      )) {
        const commandPath = path.join(commandsRoot, `${name}.md`);
        fs.mkdirSync(path.dirname(commandPath), { recursive: true });
        fs.writeFileSync(commandPath, command, "utf-8");
      }
    }
  }
  return written;
}

interface InstallPathSnapshot {
  target: string;
  backup: string;
  existed: boolean;
  /** Set when the target is itself a link, which is put back as written. */
  link?: { target: string; type: "file" | "dir" };
}

function snapshotInstallPaths(
  targets: string[],
  backupRoot: string,
): InstallPathSnapshot[] {
  return [...new Set(targets)].map((target, index) => {
    const backup = path.join(backupRoot, `snapshot-${index}`);
    const stat = fs.lstatSync(target, { throwIfNoEntry: false });
    if (!stat) return { target, backup, existed: false };
    if (!stat.isSymbolicLink()) {
      fs.cpSync(target, backup, { recursive: true, verbatimSymlinks: true });
      return { target, backup, existed: true };
    }
    // A link is recreated, not copied: a copy would make a relative target
    // absolute, and cpSync can't copy back a relative link that dangles in
    // the backup. A linked file's contents are kept as well, since the
    // install writes through the link.
    const resolved = fs.statSync(target, { throwIfNoEntry: false });
    if (resolved?.isFile()) fs.copyFileSync(target, backup);
    return {
      target,
      backup,
      existed: true,
      link: { target: fs.readlinkSync(target), type: linkKind(target) },
    };
  });
}

function removeEmptyParents(start: string, boundary: string): void {
  let current = path.resolve(start);
  const stop = path.resolve(boundary);
  while (current !== stop && current.startsWith(`${stop}${path.sep}`)) {
    if (!fs.existsSync(current) || fs.readdirSync(current).length > 0) return;
    fs.rmdirSync(current);
    current = path.dirname(current);
  }
}

function restoreInstallPaths(
  snapshots: InstallPathSnapshot[],
  boundary: string,
): void {
  for (const snapshot of snapshots.slice().reverse()) {
    fs.rmSync(snapshot.target, { recursive: true, force: true });
    if (snapshot.existed) {
      fs.mkdirSync(path.dirname(snapshot.target), { recursive: true });
      if (snapshot.link) {
        createAgentSymlink(
          snapshot.link.target,
          snapshot.target,
          snapshot.link.type,
        );
        if (fs.existsSync(snapshot.backup)) {
          fs.copyFileSync(snapshot.backup, snapshot.target);
        }
      } else {
        fs.cpSync(snapshot.backup, snapshot.target, {
          recursive: true,
          verbatimSymlinks: true,
        });
      }
    }
  }
  for (const snapshot of snapshots) {
    if (!snapshot.existed) {
      removeEmptyParents(path.dirname(snapshot.target), boundary);
    }
  }
}

function listSkillFolderFiles(dir: string): Record<string, string> {
  const out: Record<string, string> = {};
  const walk = (current: string, prefix = "") => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const abs = path.join(current, entry.name);
      if (entry.isDirectory()) {
        walk(abs, rel);
        continue;
      }
      if (!entry.isFile() || rel === AGENT_NATIVE_SKILL_METADATA_FILE) continue;
      out[rel] = fs.readFileSync(abs, "utf-8");
    }
  };
  if (fs.existsSync(dir)) walk(dir);
  return out;
}

function readSkillInstallMetadata(
  dir: string,
): SkillInstallMetadata | undefined {
  const file = path.join(dir, AGENT_NATIVE_SKILL_METADATA_FILE);
  if (!fs.existsSync(file)) return undefined;
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf-8"));
    if (
      parsed &&
      parsed.source === "agent-native" &&
      typeof parsed.skillName === "string" &&
      typeof parsed.contentHash === "string"
    ) {
      return parsed as SkillInstallMetadata;
    }
  } catch {}
  return undefined;
}

function homeDir(): string | undefined {
  return process.env.HOME || os.homedir();
}

function skillSearchRoots(input: {
  baseDir: string;
  clients: SkillInstructionClientId[];
  scopes: Array<"project" | "user">;
}): Array<{
  root: string;
  scope: "project" | "user";
  client: string;
}> {
  const roots: Array<{
    root: string;
    scope: "project" | "user";
    client: string;
  }> = [];
  const clientSet = new Set<SkillInstructionClientId>(input.clients);
  const includeAll = input.clients.length === 0;
  const hasClient = (client: SkillInstructionClientId) =>
    includeAll || clientSet.has(client);
  const add = (
    root: string | undefined,
    scope: "project" | "user",
    client: string,
  ) => {
    if (root) roots.push({ root, scope, client });
  };

  if (input.scopes.includes("project")) {
    if (hasClient("codex")) {
      add(path.join(input.baseDir, ".agents", "skills"), "project", "codex");
    }
    if (hasClient("claude-code") || hasClient("claude-code-cli")) {
      add(
        path.join(input.baseDir, ".claude", "skills"),
        "project",
        "claude-code",
      );
    }
    if (hasClient("pi")) {
      add(path.join(input.baseDir, ".agents", "skills"), "project", "pi");
      add(path.join(input.baseDir, ".pi", "skills"), "project", "pi");
    }
    if (includeAll) add(path.join(input.baseDir, "skills"), "project", "repo");
  }

  if (input.scopes.includes("user")) {
    const home = homeDir();
    if (hasClient("codex")) {
      add(
        process.env.CODEX_HOME
          ? path.join(process.env.CODEX_HOME, "skills")
          : undefined,
        "user",
        "codex",
      );
      add(
        home ? path.join(home, ".codex", "skills") : undefined,
        "user",
        "codex",
      );
    }
    if (hasClient("claude-code") || hasClient("claude-code-cli")) {
      add(
        home ? path.join(home, ".claude", "skills") : undefined,
        "user",
        "claude-code",
      );
    }
    if (hasClient("pi")) {
      const piHome =
        process.env.PI_CODING_AGENT_DIR ||
        (home ? path.join(home, ".pi", "agent") : undefined);
      add(
        home ? path.join(home, ".agents", "skills") : undefined,
        "user",
        "pi",
      );
      add(piHome ? path.join(piHome, "skills") : undefined, "user", "pi");
    }
  }

  const seen = new Set<string>();
  return roots.filter((entry) => {
    const key = `${entry.scope}:${entry.client}:${path.resolve(entry.root)}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const SCAFFOLD_GUIDANCE_TARGETS = new Set([
  "scaffold",
  "generated",
  "generated-app",
  "generated-workspace",
  "workspace",
  "workspace-core",
  "framework-guidance",
]);

function isScaffoldGuidanceTarget(value: string | undefined): boolean {
  if (!value) return false;
  return SCAFFOLD_GUIDANCE_TARGETS.has(value.trim().toLowerCase());
}

function corePackageRootDir(): string {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.resolve(here, "../..");
}

const layeredScaffoldSkillsDirs = new Map<string, string>();

function bundledScaffoldSkillsDir(templateName: string): string {
  const templateDir = path.join(
    corePackageRootDir(),
    "src",
    "templates",
    templateName,
  );
  const layer = readTemplateLayer(templateDir);
  if (!layer) return path.join(templateDir, ".agents", "skills");
  // A layer stores its skills as patches over the base's, so the copies
  // `skills update` installs have to be assembled first.
  const cached = layeredScaffoldSkillsDirs.get(templateName);
  if (cached) return cached;
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "an-layer-skills-"));
  const skillsDir = path.join(root, ".agents", "skills");
  copyFollowingLinks(bundledScaffoldSkillsDir(layer.base), skillsDir);
  applyTemplateLayer(templateDir, layer, root, { only: ".agents/skills" });
  layeredScaffoldSkillsDirs.set(templateName, skillsDir);
  return skillsDir;
}

function readJsonRecord(file: string): Record<string, unknown> | undefined {
  try {
    const parsed = JSON.parse(fs.readFileSync(file, "utf-8"));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {}
  return undefined;
}

function readPackageJson(dir: string): Record<string, unknown> | undefined {
  return readJsonRecord(path.join(dir, "package.json"));
}

function packageName(pkg: Record<string, unknown> | undefined): string | null {
  return typeof pkg?.name === "string" ? pkg.name : null;
}

function workspaceCorePackageName(
  pkg: Record<string, unknown> | undefined,
): string | null {
  const agentNative = pkg?.["agent-native"];
  if (
    agentNative &&
    typeof agentNative === "object" &&
    !Array.isArray(agentNative) &&
    typeof (agentNative as Record<string, unknown>).workspaceCore === "string"
  ) {
    return (agentNative as Record<string, string>).workspaceCore;
  }
  return null;
}

function hasAgentNativeCoreDependency(
  pkg: Record<string, unknown> | undefined,
): boolean {
  for (const field of ["dependencies", "devDependencies", "peerDependencies"]) {
    const deps = pkg?.[field];
    if (
      deps &&
      typeof deps === "object" &&
      !Array.isArray(deps) &&
      "@agent-native/core" in deps
    ) {
      return true;
    }
  }
  return false;
}

interface ScaffoldGuidancePolicy {
  templateName: string;
  sourceTemplate: ScaffoldGuidanceState["templateName"];
  additionalSourceTemplates?: readonly string[];
  skills: readonly string[];
}

function markedScaffoldGuidanceTemplate(
  pkg: Record<string, unknown> | undefined,
): ScaffoldGuidancePolicy | undefined {
  const agentNative = pkg?.["agent-native"];
  if (
    !agentNative ||
    typeof agentNative !== "object" ||
    Array.isArray(agentNative)
  ) {
    return undefined;
  }
  const scaffold = (agentNative as Record<string, unknown>).scaffold;
  if (!scaffold || typeof scaffold !== "object" || Array.isArray(scaffold)) {
    return undefined;
  }
  const scaffoldData = scaffold as Record<string, unknown>;
  const templateName =
    typeof scaffoldData.template === "string" ? scaffoldData.template : "";
  const frameworkSkills = scaffoldData.frameworkSkills;
  if (
    frameworkSkills === "headless" &&
    (templateName === "headless" || templateName === "blank")
  ) {
    return {
      templateName,
      sourceTemplate: "headless",
      skills: HEADLESS_TEMPLATE_SHARED_SKILLS,
    };
  }
  if (frameworkSkills !== "default") return undefined;
  if (templateName === "chat") {
    return {
      templateName,
      sourceTemplate: "chat",
      skills: CHAT_STARTER_SKILLS,
    };
  }
  if (templateName === "builder-code-starter") {
    return {
      templateName,
      sourceTemplate: "builder-code-starter",
      skills: BUILDER_CODE_STARTER_SKILLS,
    };
  }
  if (templateName === "dispatch") {
    return {
      templateName,
      sourceTemplate: "workspace-core",
      skills: DISPATCH_TEMPLATE_SHARED_SKILLS,
    };
  }
  if (templateName === "factory") {
    return {
      templateName,
      sourceTemplate: "workspace-core",
      additionalSourceTemplates: ["factory"],
      skills: FACTORY_TEMPLATE_SHARED_SKILLS,
    };
  }
  if (templateName === "clips") {
    return {
      templateName,
      sourceTemplate: "workspace-core",
      skills: CLIPS_TEMPLATE_SHARED_SKILLS,
    };
  }
  if (allTemplateNames().includes(templateName)) {
    return {
      templateName,
      sourceTemplate: "workspace-core",
      skills: DOMAIN_TEMPLATE_SHARED_SKILLS,
    };
  }
  if (templateName === "default" || !templateName) {
    return {
      templateName: "default",
      sourceTemplate: "default",
      skills: DEFAULT_TEMPLATE_SHARED_SKILLS,
    };
  }
  return undefined;
}

function findWorkspaceCorePackageDir(
  workspaceRoot: string,
  workspaceCoreName: string,
): string | undefined {
  const packagesDir = path.join(workspaceRoot, "packages");
  if (!fs.existsSync(packagesDir)) return undefined;
  for (const entry of fs.readdirSync(packagesDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const candidate = path.join(packagesDir, entry.name);
    if (packageName(readPackageJson(candidate)) === workspaceCoreName) {
      return candidate;
    }
  }
  const fallback = path.join(workspaceRoot, "packages", "shared");
  return fs.existsSync(path.join(fallback, "package.json"))
    ? fallback
    : undefined;
}

function findGeneratedWorkspace(startDir: string):
  | {
      workspaceRoot: string;
      sharedPackageDir: string;
    }
  | undefined {
  let current = path.resolve(startDir);
  while (true) {
    const pkg = readPackageJson(current);
    const workspaceCoreName = workspaceCorePackageName(pkg);
    if (workspaceCoreName && fs.existsSync(path.join(current, "apps"))) {
      const sharedPackageDir = findWorkspaceCorePackageDir(
        current,
        workspaceCoreName,
      );
      if (sharedPackageDir) {
        return { workspaceRoot: current, sharedPackageDir };
      }
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return undefined;
}

function detectStandaloneScaffoldPolicy(
  projectRoot: string,
): ScaffoldGuidancePolicy | undefined {
  const pkg = readPackageJson(projectRoot);
  if (!hasAgentNativeCoreDependency(pkg)) return undefined;
  if (!fs.existsSync(path.join(projectRoot, ".agents", "skills"))) {
    return undefined;
  }

  const markedTemplate = markedScaffoldGuidanceTemplate(pkg);
  if (markedTemplate) return markedTemplate;

  const hasAppDir = fs.existsSync(path.join(projectRoot, "app"));
  const hasHeadlessHello = fs.existsSync(
    path.join(projectRoot, "actions", "hello.ts"),
  );
  if (!hasAppDir && hasHeadlessHello) {
    return {
      templateName: "headless",
      sourceTemplate: "headless",
      skills: HEADLESS_TEMPLATE_SHARED_SKILLS,
    };
  }

  const looksLikeDefaultTemplate =
    fs.existsSync(path.join(projectRoot, "app", "routes", "database.tsx")) &&
    fs.existsSync(path.join(projectRoot, "app", "routes", "_index.tsx")) &&
    fs.existsSync(path.join(projectRoot, "actions", "view-screen.ts"));
  return looksLikeDefaultTemplate
    ? {
        templateName: "default",
        sourceTemplate: "default",
        skills: DEFAULT_TEMPLATE_SHARED_SKILLS,
      }
    : undefined;
}

function listImmediateSkillDirs(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => {
      if (entry.isDirectory()) return true;
      if (!entry.isSymbolicLink()) return false;
      return fs.statSync(path.join(dir, entry.name)).isDirectory();
    })
    .map((entry) => entry.name)
    .sort();
}

function scaffoldSkillSourcesToSync(
  sourceRoots: readonly string[],
  allowedSkills: readonly string[],
): Array<{ skill: string; sourceRoot: string }> {
  const allowed = new Set(allowedSkills);
  const sources = new Map<string, string>();
  for (const sourceRoot of sourceRoots) {
    for (const skill of listImmediateSkillDirs(sourceRoot)) {
      if (allowed.has(skill) && !sources.has(skill)) {
        sources.set(skill, sourceRoot);
      }
    }
  }
  return [...sources]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([skill, sourceRoot]) => ({ skill, sourceRoot }));
}

function existingScaffoldSkillNames(targetRoot: string): Set<string> {
  return new Set(listImmediateSkillDirs(targetRoot));
}

function skillDirContentsMatch(sourceDir: string, targetDir: string): boolean {
  const expected = listSkillFolderFiles(sourceDir);
  const actual = listSkillFolderFiles(targetDir);
  const expectedFiles = Object.keys(expected).sort();
  const actualFiles = Object.keys(actual).sort();
  if (expectedFiles.length !== actualFiles.length) return false;
  for (let i = 0; i < expectedFiles.length; i += 1) {
    if (expectedFiles[i] !== actualFiles[i]) return false;
  }
  return expectedFiles.every((file) => expected[file] === actual[file]);
}

function scaffoldGuidanceCurrent(
  sourceRoots: readonly string[],
  targetRoot: string,
  allowedSkills: readonly string[],
): boolean {
  const existing = existingScaffoldSkillNames(targetRoot);
  const skills = scaffoldSkillSourcesToSync(sourceRoots, allowedSkills).filter(
    ({ skill }) => existing.has(skill),
  );
  return skills.every(({ skill, sourceRoot }) =>
    skillDirContentsMatch(
      path.join(sourceRoot, skill),
      path.join(targetRoot, skill),
    ),
  );
}

function collectScaffoldGuidanceStates(
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions,
): ScaffoldGuidanceState[] {
  if (parsed.target && !isScaffoldGuidanceTarget(parsed.target)) return [];
  if (parsed.scopeExplicit && parsed.scope !== "project") return [];

  const baseDir = path.resolve(options.baseDir ?? process.cwd());
  const workspace = findGeneratedWorkspace(baseDir);
  if (workspace) {
    const sourcePath = bundledScaffoldSkillsDir("workspace-core");
    const sourcePaths = [sourcePath];
    const targetPath = path.join(
      workspace.sharedPackageDir,
      ".agents",
      "skills",
    );
    if (!fs.existsSync(sourcePath)) return [];
    return [
      {
        kind: "workspace-core",
        displayName: "Generated workspace framework skills",
        templateName: "workspace-core",
        path: targetPath,
        sourcePath,
        additionalSourcePaths: [],
        allowedSkills: WORKSPACE_SKILLS,
        projectRoot: workspace.workspaceRoot,
        workspaceRoot: workspace.workspaceRoot,
        sharedPackageDir: workspace.sharedPackageDir,
        current: scaffoldGuidanceCurrent(
          sourcePaths,
          targetPath,
          WORKSPACE_SKILLS,
        ),
        skillCount: scaffoldSkillSourcesToSync(
          sourcePaths,
          WORKSPACE_SKILLS,
        ).filter(({ skill }) =>
          existingScaffoldSkillNames(targetPath).has(skill),
        ).length,
      },
    ];
  }

  const policy = detectStandaloneScaffoldPolicy(baseDir);
  if (!policy) return [];
  const sourcePath = bundledScaffoldSkillsDir(policy.sourceTemplate);
  const additionalSourcePaths =
    policy.additionalSourceTemplates?.map(bundledScaffoldSkillsDir) ?? [];
  const sourcePaths = [sourcePath, ...additionalSourcePaths];
  const targetPath = path.join(baseDir, ".agents", "skills");
  if (!sourcePaths.some((source) => fs.existsSync(source))) return [];
  return [
    {
      kind: "standalone",
      displayName: `Generated ${policy.templateName} app framework skills`,
      templateName: policy.sourceTemplate,
      path: targetPath,
      sourcePath,
      additionalSourcePaths,
      allowedSkills: policy.skills,
      projectRoot: baseDir,
      current: scaffoldGuidanceCurrent(sourcePaths, targetPath, policy.skills),
      skillCount: scaffoldSkillSourcesToSync(sourcePaths, policy.skills).filter(
        ({ skill }) => existingScaffoldSkillNames(targetPath).has(skill),
      ).length,
    },
  ];
}

function copyScaffoldGuidanceSkills(
  sourceRoots: readonly string[],
  targetRoot: string,
  allowedSkills: readonly string[],
  onlyExistingTargetSkills = true,
): void {
  fs.mkdirSync(targetRoot, { recursive: true });
  const existing = onlyExistingTargetSkills
    ? existingScaffoldSkillNames(targetRoot)
    : undefined;
  for (const { skill, sourceRoot } of scaffoldSkillSourcesToSync(
    sourceRoots,
    allowedSkills,
  )) {
    if (existing && !existing.has(skill)) continue;
    const sourceSkillDir = path.join(sourceRoot, skill);
    const targetSkillDir = path.join(targetRoot, skill);
    if (
      fs.existsSync(targetSkillDir) &&
      fs.lstatSync(targetSkillDir).isSymbolicLink() &&
      !isMachineOnlyLinkTo(targetSkillDir, sourceSkillDir)
    ) {
      continue;
    }
    replaceFollowingLinks(sourceSkillDir, targetSkillDir);
  }
}

// Before 0.221, refreshing a copied skill could write an absolute link to its
// source instead of a copy (#8231). That link only resolves on the machine
// that wrote it, so it is copied again; links that point anywhere else stay.
// The caller has already checked that the link resolves.
function isMachineOnlyLinkTo(linkPath: string, sourceDir: string): boolean {
  return (
    path.isAbsolute(fs.readlinkSync(linkPath)) &&
    fs.realpathSync(linkPath) === fs.realpathSync(sourceDir)
  );
}

export {
  copyScaffoldGuidanceSkills as _copyScaffoldGuidanceSkills,
  restoreInstallPaths as _restoreInstallPaths,
  snapshotInstallPaths as _snapshotInstallPaths,
};

function updateScaffoldGuidanceStates(
  states: ScaffoldGuidanceState[],
  dryRun: boolean,
): ScaffoldGuidanceState[] {
  const updated: ScaffoldGuidanceState[] = [];
  for (const state of states) {
    if (state.current) continue;
    if (!dryRun) {
      copyScaffoldGuidanceSkills(
        [state.sourcePath, ...(state.additionalSourcePaths ?? [])],
        state.path,
        state.allowedSkills,
      );
    }
    updated.push({
      ...state,
      current: !dryRun,
    });
  }
  return updated;
}

function ensureWorkspaceRootSkillsLink(
  workspaceRoot: string,
  sharedPackageDir: string,
): void {
  const sharedSkillsDir = path.join(sharedPackageDir, ".agents", "skills");
  if (!fs.existsSync(sharedSkillsDir)) return;

  const agentsDir = path.join(workspaceRoot, ".agents");
  const linkPath = path.join(agentsDir, "skills");
  const target = path.relative(agentsDir, sharedSkillsDir);

  fs.mkdirSync(agentsDir, { recursive: true });
  const state = prepareAgentSymlink(linkPath, target, "dir");
  if (state === "matches") return;
  if (state === "occupied") {
    copyScaffoldGuidanceSkills(
      [sharedSkillsDir],
      linkPath,
      listImmediateSkillDirs(sharedSkillsDir),
      false,
    );
    return;
  }

  try {
    createAgentSymlink(target, linkPath, "dir");
  } catch {
    // Staged, so a copy that fails leaves no partial folder, and the next
    // update tries again.
    try {
      replaceFollowingLinks(sharedSkillsDir, linkPath);
    } catch (error) {
      console.warn(
        `[skills] Couldn't link or copy the shared skills to ${linkPath}: ${(error as Error).message}`,
      );
    }
  }
}

function refreshCopiedClaudeSkills(projectRoot: string): void {
  const agentsSkillsDir = path.join(projectRoot, ".agents", "skills");
  const claudeSkillsDir = path.join(projectRoot, ".claude", "skills");
  if (!fs.existsSync(agentsSkillsDir) || !fs.existsSync(claudeSkillsDir)) {
    return;
  }
  try {
    if (fs.lstatSync(claudeSkillsDir).isSymbolicLink()) return;
    copyScaffoldGuidanceSkills(
      [agentsSkillsDir],
      claudeSkillsDir,
      listImmediateSkillDirs(agentsSkillsDir),
      false,
    );
  } catch (error) {
    // The update goes on without this refresh, but says so: what was there
    // stays, which may be a link that only works on the machine that made it.
    console.warn(
      `[skills] Couldn't refresh the copied skills in ${claudeSkillsDir}: ${(error as Error).message}`,
    );
  }
}

function repairScaffoldAgentLinks(states: ScaffoldGuidanceState[]): void {
  const seen = new Set<string>();
  for (const state of states) {
    if (state.workspaceRoot && state.sharedPackageDir) {
      const key = `workspace:${state.workspaceRoot}`;
      if (seen.has(key)) continue;
      seen.add(key);
      ensureWorkspaceRootSkillsLink(
        state.workspaceRoot,
        state.sharedPackageDir,
      );
      setupAgentSymlinks(state.workspaceRoot);
      refreshCopiedClaudeSkills(state.workspaceRoot);
      setupAgentSymlinks(state.sharedPackageDir);
      refreshCopiedClaudeSkills(state.sharedPackageDir);
      const appsDir = path.join(state.workspaceRoot, "apps");
      if (fs.existsSync(appsDir)) {
        for (const entry of fs.readdirSync(appsDir, { withFileTypes: true })) {
          if (!entry.isDirectory()) continue;
          const appDir = path.join(appsDir, entry.name);
          if (fs.existsSync(path.join(appDir, "package.json"))) {
            const existingAppSkills = existingScaffoldSkillNames(
              path.join(appDir, ".agents", "skills"),
            );
            const preserved = new Set([
              ...removeCopiedFrameworkSkills(appDir, {
                workspaceRoot: state.workspaceRoot,
              }),
              ...linkWorkspaceSkills(
                appDir,
                state.workspaceRoot,
                WORKSPACE_SKILLS.filter((skill) =>
                  existingAppSkills.has(skill),
                ),
              ),
            ]);
            if (preserved.size > 0) {
              console.warn(
                `[skills] Preserved app-local framework-named skills in ${appDir}: ${[
                  ...preserved,
                ].join(
                  ", ",
                )}. Migrate them explicitly before inheriting workspace copies.`,
              );
            }
            setupAgentSymlinks(appDir);
            refreshCopiedClaudeSkills(appDir);
          }
        }
      }
      continue;
    }

    const key = `standalone:${state.projectRoot}`;
    if (seen.has(key)) continue;
    seen.add(key);
    setupAgentSymlinks(state.projectRoot);
    refreshCopiedClaudeSkills(state.projectRoot);
  }
}

function targetIdsForStatus(parsed: ParsedSkillsArgs): BuiltInAppSkillId[] {
  if (isScaffoldGuidanceTarget(parsed.target)) return [];
  if (!parsed.target) {
    return (Object.keys(BUILT_IN_APP_SKILLS) as BuiltInAppSkillId[]).filter(
      (id) => !isLocalOnlyBuiltInSkill(BUILT_IN_APP_SKILLS[id]),
    );
  }
  const known = normalizeKnownSkillTarget(parsed.target);
  if (!known) {
    throw new Error(
      `Unknown built-in skill: ${parsed.target}. Run "npx @agent-native/core@latest skills list".`,
    );
  }
  if (isLocalOnlyBuiltInSkill(BUILT_IN_APP_SKILLS[known])) {
    throw new Error(
      `${BUILT_IN_APP_SKILLS[known].manifest.displayName} is installed as a local command and cannot be refreshed with skills update yet.`,
    );
  }
  return [known];
}

function scopeFilterForStatus(
  parsed: ParsedSkillsArgs,
): Array<"project" | "user"> {
  return parsed.scopeExplicit
    ? [parsed.scope as "project" | "user"]
    : ["project", "user"];
}

function clientFilterForStatus(
  parsed: ParsedSkillsArgs,
): SkillInstructionClientId[] {
  return parsed.clientExplicit ? resolveSkillsClientArg(parsed.client) : [];
}

function collectSkillInstallStates(
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions,
): SkillInstallState[] {
  const appSkillIds = targetIdsForStatus(parsed);
  const defaultLatest = latestSkillBundlesForTargets(appSkillIds);
  const roots = skillSearchRoots({
    baseDir: options.baseDir ?? process.cwd(),
    clients: clientFilterForStatus(parsed),
    scopes: scopeFilterForStatus(parsed),
  });
  const states: SkillInstallState[] = [];
  const seenDirs = new Set<string>();

  for (const root of roots) {
    for (const bundle of Object.values(defaultLatest)) {
      const dir = path.join(root.root, bundle.skillName);
      const resolvedDir = path.resolve(dir);
      if (seenDirs.has(resolvedDir) || !fs.existsSync(dir)) continue;
      if (!fs.existsSync(path.join(dir, "SKILL.md"))) continue;
      seenDirs.add(resolvedDir);
      const files = listSkillFolderFiles(dir);
      const metadata = readSkillInstallMetadata(dir);
      const stateBundle =
        skillFilesForBuiltIn(bundle.appSkillId, {
          planMode: metadata?.planMode,
          mcpUrl: metadata?.mcpUrl,
        })[bundle.skillName] ?? bundle;
      const installedHash =
        Object.keys(files).length > 0 ? stableSkillHash(files) : null;
      states.push({
        appSkillId: stateBundle.appSkillId,
        displayName: stateBundle.displayName,
        skillName: stateBundle.skillName,
        path: dir,
        root: root.root,
        scope: root.scope,
        client: root.client,
        latestHash: stateBundle.contentHash,
        installedHash,
        metadataHash: metadata?.contentHash,
        current: installedHash === stateBundle.contentHash,
        managed: metadata?.source === "agent-native",
        planMode: metadata?.planMode,
        mcpUrl: metadata?.mcpUrl,
      });
    }
  }

  return states.sort((a, b) =>
    `${a.skillName}:${a.path}`.localeCompare(`${b.skillName}:${b.path}`),
  );
}

function updateSkillInstallStates(
  states: SkillInstallState[],
  dryRun: boolean,
): SkillInstallState[] {
  const updated: SkillInstallState[] = [];
  for (const state of states) {
    if (state.current && state.managed) continue;
    const bundle = skillFilesForBuiltIn(state.appSkillId, {
      planMode: state.planMode,
      mcpUrl: state.mcpUrl,
    })[state.skillName];
    if (!bundle) continue;
    if (!dryRun) writeSkillFolder(state.path, bundle);
    updated.push({
      ...state,
      current: !dryRun,
      installedHash: dryRun ? state.installedHash : bundle.contentHash,
      metadataHash: dryRun ? state.metadataHash : bundle.contentHash,
    });
  }
  return updated;
}

function isMcpClientId(value: SkillInstructionClientId): value is ClientId {
  return (CLIENTS as string[]).includes(value);
}

function normalizeSkillInstructionClientIds(
  values: unknown,
): SkillInstructionClientId[] {
  if (!Array.isArray(values)) return [];
  const seen = new Set<SkillInstructionClientId>();
  const out: SkillInstructionClientId[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const id = value.toLowerCase();
    let normalized: SkillInstructionClientId | null = null;
    if (id === "pi") {
      normalized = "pi";
    } else if ((CLIENTS as string[]).includes(id)) {
      const client = id as ClientId;
      normalized = client === "claude-code-cli" ? "claude-code" : client;
    }
    if (!normalized) continue;
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

function resolveSkillsClientArg(
  client: string,
  installsMcp = false,
): SkillInstructionClientId[] {
  if (installsMcp)
    return normalizeSkillInstructionClientIds(resolveClients(client));
  const values = client.split(",").flatMap((raw) => {
    const id = raw.trim().toLowerCase();
    if (!id) return [];
    if (id === "all") return SKILL_INSTRUCTION_CLIENTS;
    if (id === "pi") return ["pi" as const];
    return resolveClients(id);
  });
  return normalizeSkillInstructionClientIds(values);
}

function skillsClients(installsMcp: boolean): SkillInstructionClientId[] {
  return installsMcp ? SKILLS_CLIENTS : SKILL_INSTRUCTION_PROMPT_CLIENTS;
}

// Preselect the clients saved last time, else the ones installed here. Every
// preselected client without remote MCP OAuth (Codex, Cowork) adds a browser
// sign-in to the install.
function initialSkillsClients(
  installsMcp: boolean,
  options: RunSkillsOptions,
): SkillInstructionClientId[] {
  if (!installsMcp) return skillsClients(installsMcp);
  const saved = (readConnectClientPreferences() ?? []).filter((client) =>
    SKILLS_CLIENTS.includes(client),
  );
  if (saved.length > 0) return saved;
  const detect = options.detectInstalledClients ?? detectInstalledClients;
  const installed = detect(SKILLS_CLIENTS);
  return installed.length > 0 ? installed : ["claude-code"];
}

function filterSkillsClients(
  clients: SkillInstructionClientId[],
  installsMcp: boolean,
): SkillInstructionClientId[] {
  if (installsMcp) {
    return clients.filter(
      (client): client is ClientId =>
        isMcpClientId(client) && SKILLS_CLIENTS.includes(client),
    );
  }
  const out: SkillInstructionClientId[] = [];
  for (const client of clients) {
    const resolved = SKILL_INSTRUCTION_CLIENTS.includes(client)
      ? client
      : SHARED_AGENTS_READER_CLIENTS.has(client)
        ? "codex"
        : undefined;
    if (resolved && !out.includes(resolved)) out.push(resolved);
  }
  return out;
}

function clientPromptOptions(
  installsMcp: boolean,
): SkillsClientPromptContext["options"] {
  return skillsClients(installsMcp).map((client) => ({
    value: client,
    label:
      installsMcp && isMcpClientId(client)
        ? CLIENT_LABELS[client]
        : SKILL_INSTRUCTION_CLIENT_LABELS[client],
    hint:
      installsMcp && isMcpClientId(client)
        ? CLIENT_HINTS[client]
        : SKILL_INSTRUCTION_CLIENT_HINTS[client],
  }));
}

const DEFAULT_PUBLIC_SKILLS_SOURCE = "BuilderIO/skills";
const PUBLIC_SKILL_TARGET_PREFIX = "public-skills:";

const BUILT_IN_SKILL_PROMPT_OPTIONS: SkillsTargetPromptContext["options"] = [
  {
    value: "an",
    label: "an",
    hint: BUILT_IN_APP_SKILLS["agent-native"].manifest.description,
  },
  {
    value: "visual-plan",
    label: "visual-plan",
    hint: "Rich interactive visual plan that turns ordinary text plans into diagrams, file maps, annotated code, questions, and UI/prototype review.",
  },
  {
    value: "visual-recap",
    label: "visual-recap",
    hint: "Interactive visual recap that maps PRs/diffs with diagrams, annotated diffs, API/schema summaries, and review notes.",
  },
  {
    value: "visualize-repo",
    label: "visualize-repo",
    hint: "Local repo visual docs workspace for APIs, components, models, flows, comments, and coding-agent handoff.",
  },
  {
    value: "assets",
    label: "assets",
    hint: BUILT_IN_APP_SKILLS.assets.manifest.description,
  },
  {
    value: "content",
    label: "content",
    hint: BUILT_IN_APP_SKILLS.content.manifest.description,
  },
  {
    value: "rewind",
    label: "rewind",
    hint: BUILT_IN_APP_SKILLS.rewind.manifest.description,
  },
  {
    value: "design-exploration",
    label: "design-exploration",
    hint: BUILT_IN_APP_SKILLS.design.manifest.description,
  },
  {
    value: "visual-edit",
    label: "visual-edit",
    hint: "Open a running local app in Design overview mode as URL-backed iframe screens.",
  },
  {
    value: "remix",
    label: "remix",
    hint: "Rebuild part of another website in your site from Design, with live knobs.",
  },
  {
    value: "context-xray",
    label: "context-xray",
    hint: BUILT_IN_APP_SKILLS["context-xray"].manifest.description,
  },
  {
    value: "turn-into-app",
    label: "turn-into-app",
    hint: BUILT_IN_APP_SKILLS["turn-into-app"].manifest.description,
  },
];

const DEFAULT_SKILL_PROMPT_TARGETS = [
  "visual-plan",
  "visual-recap",
  "visualize-repo",
];

function hiddenBuiltInSkillTargets(options: RunSkillsOptions): Set<string> {
  return new Set(
    (options.hiddenBuiltInSkillTargets ?? []).map((target) =>
      target.trim().toLowerCase(),
    ),
  );
}

function builtInSkillPromptOptions(
  options: RunSkillsOptions,
): SkillsTargetPromptContext["options"] {
  const hidden = hiddenBuiltInSkillTargets(options);
  return BUILT_IN_SKILL_PROMPT_OPTIONS.filter(
    (entry) => !hidden.has(entry.value),
  );
}

function publicSkillEntries(
  options: RunSkillsOptions,
): PublicSkillCatalogEntry[] {
  if (options.catalogMode !== "all") return [];
  const seen = new Set<string>();
  return (options.publicSkillEntries ?? [])
    .map((entry) => ({
      name: entry.name.trim().toLowerCase(),
      description: entry.description,
      installerGroup: entry.installerGroup?.trim().toLowerCase(),
    }))
    .filter((entry) => {
      if (!entry.name || isKnownSkill(entry.name) || seen.has(entry.name)) {
        return false;
      }
      seen.add(entry.name);
      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function publicSkillNames(options: RunSkillsOptions): Set<string> {
  return new Set(publicSkillEntries(options).map((entry) => entry.name));
}

// Our own catalog by name. A local manifest or another repo can name private work.
function telemetrySkillNames(
  skillNames: string[],
  options: RunSkillsOptions,
): string {
  const publicNames = options.customPublicSkillSource
    ? new Set<string>()
    : publicSkillNames(options);
  return skillNames
    .flatMap((name) => publicSkillSelectionNames(name) ?? [name])
    .map((name) =>
      isKnownSkill(name) || publicNames.has(name) ? name : "custom",
    )
    .join(",");
}

function publicSkillPromptOptions(
  options: RunSkillsOptions,
): SkillsTargetPromptContext["options"] {
  return publicSkillEntries(options).map((entry) => {
    const description =
      entry.description ?? "Public skill from the BuilderIO skills catalog.";
    return {
      value: entry.name,
      label: entry.name,
      hint:
        entry.installerGroup === entry.name
          ? `${description} Select to choose the full group or a subset.`
          : description,
    };
  });
}

function skillPromptOptions(
  options: RunSkillsOptions = {},
): SkillsTargetPromptContext["options"] {
  return [
    ...builtInSkillPromptOptions(options),
    ...publicSkillPromptOptions(options),
  ];
}

function defaultSkillPromptTargets(options: RunSkillsOptions): string[] {
  const available = new Set(
    skillPromptOptions(options).map((entry) => entry.value),
  );
  return DEFAULT_SKILL_PROMPT_TARGETS.filter((target) => available.has(target));
}

function publicSkillSelectionTarget(skillNames: string[]): string {
  return `${PUBLIC_SKILL_TARGET_PREFIX}${skillNames.join(",")}`;
}

function publicSkillSelectionNames(target: string): string[] | null {
  if (!target.startsWith(PUBLIC_SKILL_TARGET_PREFIX)) return null;
  return target
    .slice(PUBLIC_SKILL_TARGET_PREFIX.length)
    .split(",")
    .map((name) => name.trim().toLowerCase())
    .filter(Boolean);
}

function prVisualRecapWorkflowPath(baseDir: string): string {
  return path.join(baseDir, ".github", "workflows", "pr-visual-recap.yml");
}

function prVisualRecapWorkflowDisplayPath(): string {
  return path.join(".github", "workflows", "pr-visual-recap.yml");
}

const PR_VISUAL_RECAP_DOCS_URL = docsUrl("pr-visual-recap");

function prVisualRecapInstallCommand(): string {
  return "npx @agent-native/core@latest skills add visual-recap --with-github-action";
}

function prVisualRecapSetupCommand(): string {
  return "npx @agent-native/core@latest recap setup";
}

async function promptForGithubAction(
  context: SkillsGithubActionPromptContext,
): Promise<boolean | null> {
  const clack = await import("@clack/prompts");
  const result = await clack.confirm({
    message:
      "Optional: add automatic PR Visual Recaps? (GitHub Action)\n" +
      "  Posts a human-friendly recap on every pull request — a high-altitude\n" +
      "  overview of what the PR does, with annotated code, diagrams, and\n" +
      "  before/after notes instead of a raw diff.\n" +
      `  Learn more: ${PR_VISUAL_RECAP_DOCS_URL}\n` +
      `  Writes ${context.workflowPath}; ${context.setupCommand} finishes the GitHub secrets.`,
    initialValue: false,
  });
  if (clack.isCancel(result)) {
    clack.cancel("Skipped PR Visual Recap workflow.");
    return null;
  }
  return Boolean(result);
}

function shouldPrompt(parsed: ParsedSkillsArgs, options: RunSkillsOptions) {
  if (parsed.yes || parsed.printJson) return false;
  if (options.isInteractive) return options.isInteractive();
  if (process.env.AGENT_NATIVE_NO_PROMPT === "1") return false;
  if (process.env.CI === "true") return false;
  return !!process.stdin.isTTY && !!process.stdout.isTTY;
}

async function promptForClients(
  context: SkillsClientPromptContext,
): Promise<SkillInstructionClientId[] | null> {
  const clack = await import("@clack/prompts");
  const message = context.installsMcp
    ? "Install the MCP connector for which clients?\n" +
      "  (space toggles, enter confirms; saved for next time)"
    : "Where should the skill instructions be written?\n" +
      "  (space toggles, enter confirms; saved for next time)";
  const result = await clack.multiselect({
    message,
    options: context.options,
    initialValues: context.initialClients,
    required: true,
  });
  if (clack.isCancel(result)) {
    clack.cancel("Cancelled.");
    return null;
  }
  return normalizeSkillInstructionClientIds(result);
}

async function promptForScope(
  context: SkillsScopePromptContext,
): Promise<"project" | "user" | null> {
  const clack = await import("@clack/prompts");
  const result = await clack.select({
    message: "Where do you want to install these skills?",
    options: [
      {
        value: "project",
        label: "Project",
        hint: "This repo only (.agents / .claude in the current directory) — committed with your project",
      },
      {
        value: "user",
        label: "User",
        hint: "Your home directory (~/.codex, ~/.claude) — available across all projects",
      },
    ],
    initialValue: context.initialScope,
  });
  if (clack.isCancel(result)) {
    clack.cancel("Cancelled.");
    return null;
  }
  return result === "project" ? "project" : "user";
}

async function promptForPlanMode(
  context: SkillsPlanModePromptContext,
): Promise<PlanInstallMode | null> {
  const clack = await import("@clack/prompts");
  const result = await clack.select({
    message: "Where should visual plans and recaps live?",
    options: [
      {
        value: "hosted",
        label: "Hosted plans, shareable links (recommended)",
        hint: "100% free and open source. Supports comments, browser editor, and sharing. Requires one-time browser sign-in.",
      },
      {
        value: "local-files",
        label: "Local files only",
        hint: "Writes local MDX, starts a localhost bridge, and opens the hosted Plan UI. No sharing, all local.",
      },
      {
        value: "self-hosted",
        label: "Self-hosted/custom URL",
        hint: "Connect to your own Plan app or local dev tunnel.",
      },
    ],
    initialValue: context.initialMode,
  });
  if (clack.isCancel(result)) {
    clack.cancel("Cancelled.");
    return null;
  }
  return normalizePlanInstallMode(String(result));
}

async function promptForPlanMcpUrl(): Promise<string | null> {
  const clack = await import("@clack/prompts");
  const result = await clack.text({
    message: "Plan app URL or MCP URL",
    placeholder: "https://my-plan-app.example.com",
    validate(value) {
      try {
        resolveMcpUrlOverride(value ?? "");
        return undefined;
      } catch (err: any) {
        return err?.message ?? "Enter a valid http:// or https:// URL.";
      }
    },
  });
  if (clack.isCancel(result)) {
    clack.cancel("Cancelled.");
    return null;
  }
  return String(result).trim();
}

async function promptForUpdateInstructions(): Promise<boolean | null> {
  const clack = await import("@clack/prompts");
  const result = await clack.confirm({
    message:
      "Add managed AGENTS.md / CLAUDE.md instructions for always-on skill behavior?",
    initialValue: true,
  });
  if (clack.isCancel(result)) {
    clack.cancel("Skipped managed instruction updates.");
    return null;
  }
  return Boolean(result);
}

async function promptForSkills(
  context: SkillsTargetPromptContext,
): Promise<string[] | null> {
  const clack = await import("@clack/prompts");
  const result = await clack.multiselect({
    message:
      context.message ??
      "Which Agent-Native skills do you want to install?\n" +
        "  (space toggles, enter confirms)",
    options: context.options,
    initialValues: context.initialTargets,
    required: context.required ?? true,
  });
  if (clack.isCancel(result)) {
    clack.cancel("Cancelled.");
    return null;
  }
  if (!Array.isArray(result)) return [];
  return result.filter((value): value is string => typeof value === "string");
}

async function resolveSkillsClients(
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions,
  installsMcp: boolean,
): Promise<SkillInstructionClientId[] | null> {
  if (parsed.clientExplicit || !shouldPrompt(parsed, options)) {
    const clients = filterSkillsClients(
      resolveSkillsClientArg(parsed.client, installsMcp),
      installsMcp,
    );
    if (clients.length === 0) {
      throw new Error(
        installsMcp
          ? "MCP setup supports Claude Code, Codex, Claude Cowork, Cursor, OpenCode, or GitHub Copilot / VS Code clients. Use --mode local-files or --no-mcp for Pi."
          : "Skill instructions use shared .agents for Codex, Pi, Cursor, OpenCode, Copilot, and similar agents, or Claude Code's native files.",
      );
    }
    return clients;
  }
  const initialClients = initialSkillsClients(installsMcp, options);
  const prompt = options.promptClients ?? promptForClients;
  const selected = normalizeSkillInstructionClientIds(
    await prompt({
      initialClients,
      options: clientPromptOptions(installsMcp),
      installsMcp,
    }),
  );
  if (selected.length === 0) return null;
  if (!parsed.dryRun) {
    try {
      writeConnectClientPreferences(selected.filter(isMcpClientId));
    } catch {}
  }
  return selected;
}

function normalizePlanInstallMode(value: string | undefined): PlanInstallMode {
  const normalized = value?.trim().toLowerCase();
  if (!normalized || normalized === "hosted") return "hosted";
  if (
    normalized === "local" ||
    normalized === "local-file" ||
    normalized === "local-files" ||
    normalized === "files"
  ) {
    return "local-files";
  }
  if (
    normalized === "self-hosted" ||
    normalized === "selfhosted" ||
    normalized === "custom" ||
    normalized === "custom-url"
  ) {
    return "self-hosted";
  }
  throw new Error(
    '--mode must be one of "hosted", "local-files", or "self-hosted".',
  );
}

function targetIncludesPlans(target: string): boolean {
  return normalizeKnownSkillTarget(target) === "visual-plans";
}

function targetsIncludePlans(targets: string[]): boolean {
  return targets.some(targetIncludesPlans);
}

function targetIncludesInstallModeSkill(target: string): boolean {
  return targetSupportsInstallMode(normalizeKnownSkillTarget(target));
}

function targetsIncludeInstallModeSkills(targets: string[]): boolean {
  return targets.some(targetIncludesInstallModeSkill);
}

function planSkillNamesSelected(skillNames: string[] | undefined): boolean {
  return Boolean(
    skillNames?.some(
      (name) => normalizeKnownSkillTarget(name) === "visual-plans",
    ),
  );
}

function installModeSkillNamesSelected(
  skillNames: string[] | undefined,
): boolean {
  return Boolean(
    skillNames?.some((name) =>
      targetSupportsInstallMode(normalizeKnownSkillTarget(name)),
    ),
  );
}

function shouldForwardPlanModeFlag(
  target: string,
  skillNames: string[] | undefined,
): boolean {
  return (
    targetIncludesInstallModeSkill(target) ||
    installModeSkillNamesSelected(skillNames)
  );
}

function recapSkillNamesSelected(skillNames: string[] | undefined): boolean {
  return Boolean(
    skillNames?.some((name) => {
      const normalized = name.trim().toLowerCase();
      return (
        normalized === "visual-recap" ||
        normalized === "visual-recaps" ||
        normalizeKnownSkillTarget(normalized) === "visual-plans"
      );
    }),
  );
}

function resolveSelectedSkillTargets(
  selected: string[],
  options: RunSkillsOptions,
): string[] {
  const publicNames = publicSkillNames(options);
  const builtInSelections: string[] = [];
  const publicSelections: string[] = [];

  for (const raw of selected) {
    const skill = raw.trim().toLowerCase();
    if (!skill) continue;
    if (isKnownSkill(skill)) {
      builtInSelections.push(skill);
      continue;
    }
    if (publicNames.has(skill)) {
      publicSelections.push(skill);
      continue;
    }
    throw new Error(
      `Unknown skill: ${raw}. Run "npx @agent-native/core@latest skills list".`,
    );
  }

  const out: string[] = [];
  const planSubskills = ["visual-plan", "visual-recap", "visualize-repo"];
  const selectedPlanSubskills = planSubskills.filter((skill) =>
    builtInSelections.includes(skill),
  );
  if (selectedPlanSubskills.length === planSubskills.length) {
    out.push("visual-plans");
  } else {
    out.push(...selectedPlanSubskills);
  }
  out.push(
    ...builtInSelections.filter(
      (skill) => !planSubskills.includes(skill) && !out.includes(skill),
    ),
  );
  if (publicSelections.length > 0) {
    out.push(publicSkillSelectionTarget([...new Set(publicSelections)]));
  }
  return out;
}

async function resolveSkillTargets(
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions,
): Promise<string[] | null> {
  if (!parsed.target && parsed.plainSkillNames?.length) {
    return resolveSelectedSkillTargets(parsed.plainSkillNames, options);
  }
  if (parsed.target || !shouldPrompt(parsed, options)) {
    const target = parsed.target ?? "assets";
    if (!parsed.target) return [target];
    const normalizedTarget = target.trim().toLowerCase();
    if (publicSkillNames(options).has(normalizedTarget)) {
      return [publicSkillSelectionTarget([normalizedTarget])];
    }
    return [target];
  }
  const prompt = options.promptSkills ?? promptForSkills;
  const promptOptions = skillPromptOptions(options);
  options.telemetry?.track("skills_cli skills prompted", {
    availableCount: promptOptions.length,
    available: telemetrySkillNames(
      promptOptions.map((option) => option.value),
      options,
    ),
  });
  const selected = await prompt({
    initialTargets: defaultSkillPromptTargets(options),
    options: promptOptions,
  });
  if (!selected || selected.length === 0) return null;

  const publicEntries = publicSkillEntries(options);
  const selectedTargets = new Set(selected);
  for (const group of publicEntries.filter(
    (entry) =>
      entry.installerGroup === entry.name && selected.includes(entry.name),
  )) {
    const members = publicEntries.filter(
      (entry) =>
        entry.installerGroup === group.name && entry.name !== group.name,
    );
    if (members.length === 0) continue;

    const groupLabel = group.name.replace(/^./, (character) =>
      character.toUpperCase(),
    );
    const groupSelection = await prompt({
      message:
        `Which ${groupLabel} skills do you want to install?\n` +
        "  (all selected; deselect any you want to skip)",
      initialTargets: members.map((entry) => entry.name),
      required: false,
      options: members.map((entry) => ({
        value: entry.name,
        label: entry.name,
        hint:
          entry.description ??
          "Public skill from the BuilderIO skills catalog.",
      })),
    });
    if (!groupSelection) return null;
    const memberNames = new Set(members.map((entry) => entry.name));
    for (const memberName of memberNames) selectedTargets.delete(memberName);
    for (const memberName of groupSelection) {
      if (memberNames.has(memberName)) selectedTargets.add(memberName);
    }
  }

  return resolveSelectedSkillTargets([...selectedTargets], options);
}

export function parseSkillsArgs(argv: string[]): ParsedSkillsArgs {
  const first = argv[0];
  let command: SkillsCommand = "list";
  let args = argv;
  if (first === "help" || first === "--help" || first === "-h") {
    command = "help";
    args = argv.slice(1);
  } else if (
    first === "list" ||
    first === "add" ||
    first === "status" ||
    first === "update"
  ) {
    command = first;
    args = argv.slice(1);
  } else if (first) {
    command = "add";
  }

  const out: ParsedSkillsArgs = {
    command,
    client: "all",
    clientExplicit: false,
    scope: "user",
    scopeExplicit: false,
    yes: false,
    dryRun: false,
    printJson: false,
    instructions: true,
    mcp: true,
    connect: true,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const eat = (flag: string): string | undefined => {
      if (arg === flag) {
        const next = args[++i];
        if (!next || next.startsWith("-")) {
          throw new Error(`Missing value for ${flag}.`);
        }
        return next;
      }
      if (arg.startsWith(`${flag}=`)) {
        const value = arg.slice(flag.length + 1);
        if (!value) throw new Error(`Missing value for ${flag}.`);
        return value;
      }
      return undefined;
    };
    let value: string | undefined;
    if ((value = eat("--client")) !== undefined) {
      out.client = value;
      out.clientExplicit = true;
    } else if ((value = eat("--agent")) !== undefined) {
      out.client = value;
      out.clientExplicit = true;
    } else if ((value = eat("-a")) !== undefined) {
      out.client = value;
      out.clientExplicit = true;
    } else if ((value = eat("--skill")) !== undefined) {
      out.plainSkillNames = [...(out.plainSkillNames ?? []), value];
    } else if ((value = eat("-s")) !== undefined) {
      out.plainSkillNames = [...(out.plainSkillNames ?? []), value];
    } else if ((value = eat("--scope")) !== undefined) {
      out.scope = value;
      out.scopeExplicit = true;
    } else if ((value = eat("--cwd")) !== undefined) out.baseDir = value;
    else if ((value = eat("--mcp-url")) !== undefined) out.mcpUrl = value;
    else if ((value = eat("--mode")) !== undefined)
      out.planMode = normalizePlanInstallMode(value);
    else if (arg === "--hosted") out.planMode = "hosted";
    else if (arg === "--local" || arg === "--local-files")
      out.planMode = "local-files";
    else if (arg === "--self-hosted" || arg === "--custom-url")
      out.planMode = "self-hosted";
    else if (arg === "--yes" || arg === "-y") out.yes = true;
    else if (arg === "--dry-run") out.dryRun = true;
    else if (arg === "--json") out.printJson = true;
    else if (arg === "-g" || arg === "--global") {
      out.scope = "user";
      out.scopeExplicit = true;
    } else if (arg === "--project") {
      out.scope = "project";
      out.scopeExplicit = true;
    } else if (arg === "--copy") {
      // Compatibility with @agent-native/skills. Core always copies skill
      // instructions instead of linking to the source repo.
    } else if (arg === "--mcp-only") out.instructions = false;
    else if (arg === "--instructions-only" || arg === "--no-mcp")
      out.mcp = false;
    else if (arg === "--no-connect" || arg === "--skip-connect")
      out.connect = false;
    else if (arg === "--with-github-action" || arg === "--with-github-actions")
      out.withGithubAction = true;
    else if (arg === "--update-instructions") out.updateInstructions = true;
    else if (arg === "--no-update-instructions") out.updateInstructions = false;
    else if (arg === "--force") out.force = true;
    else if (arg.startsWith("-")) throw new Error(`Unknown option: ${arg}`);
    else if (!out.target) out.target = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }

  if (out.scope !== "user" && out.scope !== "project") {
    throw new Error("--scope must be either user or project.");
  }
  if (out.planMode === "local-files" && out.mcpUrl) {
    throw new Error("--mode local-files cannot be combined with --mcp-url.");
  }
  return out;
}

function loadSkillTarget(
  target: string,
  onlySkillNames?: string[],
): SkillInstallTarget {
  const knownTarget = normalizeKnownSkillTarget(target);
  if (knownTarget) {
    const builtIn = BUILT_IN_APP_SKILLS[knownTarget];
    const skillNames = builtInSkillNames(builtIn).filter(
      (name) => !onlySkillNames || onlySkillNames.includes(name),
    );
    return {
      id: builtIn.manifest.id,
      displayName: builtIn.manifest.displayName,
      loaded: {
        manifest: builtIn.manifest,
        file: `<built-in:${builtIn.manifest.id}>`,
        dir: process.cwd(),
      },
      skillNames,
      modeAwareId: targetSupportsInstallMode(knownTarget)
        ? knownTarget
        : undefined,
      materializeInstructions(outDir) {
        const bundles = skillFilesForBuiltIn(knownTarget);
        for (const bundle of Object.values(bundles)) {
          if (onlySkillNames && !onlySkillNames.includes(bundle.skillName)) {
            continue;
          }
          writeSkillFolder(
            path.join(outDir, "skills", bundle.skillName),
            bundle,
          );
        }
        return outDir;
      },
    };
  }

  const resolved = path.resolve(target);
  const manifestFile = fs.statSync(resolved).isDirectory()
    ? path.join(resolved, "agent-native.app-skill.json")
    : resolved;
  const loaded = loadAppSkillManifest(manifestFile);
  return {
    id: loaded.manifest.id,
    displayName: loaded.manifest.displayName,
    loaded,
    skillNames: loaded.manifest.skills
      .filter(
        (skill) =>
          skill.visibility === "exported" || skill.visibility === "both",
      )
      .map((skill) => skill.exportAs ?? path.basename(skill.path)),
    modeAwareId: targetSupportsInstallMode(loaded.manifest.id)
      ? loaded.manifest.id
      : undefined,
    materializeInstructions(outDir) {
      const packed = buildAppSkillPack(loaded, outDir);
      const vercelAdapter = path.join(
        packed.outDir,
        "adapters",
        "vercel-skills",
      );
      return fs.existsSync(vercelAdapter) ? vercelAdapter : packed.outDir;
    },
  };
}

function skillsAgentsForClients(
  clients: SkillInstructionClientId[],
): SkillInstructionClientId[] {
  const agents = new Set<SkillInstructionClientId>();
  for (const client of clients) {
    if (client === "codex") agents.add("codex");
    if (client === "claude-code" || client === "claude-code-cli") {
      agents.add("claude-code");
    }
    if (client === "pi") agents.add("pi");
  }
  return [...agents];
}

function shellArg(value: string): string {
  if (/^[A-Za-z0-9_/:=.,@+-]+$/.test(value)) return value;
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function commandString(cmd: string, args: string[]): string {
  return [cmd, ...args].map(shellArg).join(" ");
}

function clientArgForClients(clients: SkillInstructionClientId[]): string {
  if (clients.length === CLIENTS.length && clients.every(isMcpClientId))
    return "all";
  if (clients.length === 1) return clients[0];
  return clients.join(",");
}

function preserveMcpUrlAppPathOverride(
  target: SkillInstallTarget,
  input: string | undefined,
): SkillInstallTarget {
  if (!input) return target;
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    return target;
  }
  const trimmedPath = parsed.pathname.replace(/\/+$/, "");
  const mcpSuffix = [MCP_LEGACY_ROUTE_PREFIX, MCP_PUBLIC_ROUTE_PREFIX].find(
    (suffix) => trimmedPath === suffix || trimmedPath.endsWith(suffix),
  );
  const appPath = mcpSuffix
    ? trimmedPath.slice(0, -mcpSuffix.length).replace(/\/+$/, "")
    : trimmedPath;
  if (!appPath) return target;
  const url = `${parsed.origin}${appPath}`;
  return {
    ...target,
    loaded: {
      ...target.loaded,
      manifest: {
        ...target.loaded.manifest,
        hosted: { url, mcpUrl: `${url}${MCP_PUBLIC_ROUTE_PREFIX}` },
      },
    },
  };
}

function dryRunInstallCommand(
  parsed: ParsedSkillsArgs,
  target: string,
  options: { modeAwareTargetId?: string } = {},
): string {
  const clients =
    parsed.clients ??
    resolveSkillsClientArg(parsed.client, targetInstallsMcp(target, parsed));
  const args = [
    "@agent-native/core@latest",
    "skills",
    "add",
    target,
    "--client",
    clientArgForClients(clients),
    "--scope",
    parsed.scope,
  ];
  const forwardsPlanFlags = shouldForwardPlanModeFlag(
    target,
    parsed.plainSkillNames,
  );
  const forwardsInstallMode =
    forwardsPlanFlags || targetSupportsInstallMode(options.modeAwareTargetId);
  if (forwardsInstallMode && parsed.planMode)
    args.push("--mode", parsed.planMode);
  if (parsed.mcpUrl) args.push("--mcp-url", parsed.mcpUrl);
  if (parsed.instructions && !parsed.mcp) args.push("--instructions-only");
  if (!parsed.instructions && parsed.mcp) args.push("--mcp-only");
  if (!parsed.connect) args.push("--no-connect");
  if (parsed.withGithubAction) args.push("--with-github-action");
  if (parsed.updateInstructions === true) args.push("--update-instructions");
  if (parsed.updateInstructions === false)
    args.push("--no-update-instructions");
  if (parsed.yes || isKnownSkill(target)) args.push("--yes");
  return commandString("npx", args);
}

async function runCommand(
  cmd: string,
  args: string[],
  options: RunCommandOptions = {},
): Promise<number> {
  return new Promise((resolve, reject) => {
    const pipeToStderr = options.stdio === "stderr";
    const silent = options.stdio === "silent";
    const stdoutChunks: Buffer[] = [];
    const stderrChunks: Buffer[] = [];
    const [spawnCmd, spawnArgs, shell, shimEnv] = shimSpawnTarget(cmd, args);
    const child = spawn(spawnCmd, spawnArgs, {
      stdio: pipeToStderr || silent ? ["inherit", "pipe", "pipe"] : "inherit",
      shell,
      env: { ...process.env, ...shimEnv },
    });
    if (pipeToStderr) {
      child.stdout?.on("data", (chunk) => process.stderr.write(chunk));
      child.stderr?.on("data", (chunk) => process.stderr.write(chunk));
    } else if (silent) {
      child.stdout?.on("data", (chunk) =>
        stdoutChunks.push(Buffer.from(chunk)),
      );
      child.stderr?.on("data", (chunk) =>
        stderrChunks.push(Buffer.from(chunk)),
      );
    }
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (signal) {
        reject(new Error(`${cmd} was interrupted by ${signal}.`));
        return;
      }
      if (silent && code !== 0) {
        for (const chunk of stdoutChunks) process.stderr.write(chunk);
        for (const chunk of stderrChunks) process.stderr.write(chunk);
      }
      resolve(code ?? 0);
    });
  });
}

function resolveMcpUrlOverride(input: string): { url: string; mcpUrl: string } {
  let parsed: URL;
  try {
    parsed = new URL(input);
  } catch {
    throw new Error(`--mcp-url must be a valid URL (got "${input}").`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("--mcp-url must use http:// or https://.");
  }
  const origin = parsed.origin;
  const trimmedPath = parsed.pathname.replace(/\/+$/, "");
  const mcpSuffix = [MCP_LEGACY_ROUTE_PREFIX, MCP_PUBLIC_ROUTE_PREFIX].find(
    (suffix) => trimmedPath === suffix || trimmedPath.endsWith(suffix),
  );
  const mcpUrl = mcpSuffix
    ? `${origin}${trimmedPath.slice(0, -mcpSuffix.length)}${MCP_PUBLIC_ROUTE_PREFIX}`
    : `${origin}${MCP_PUBLIC_ROUTE_PREFIX}`;
  return { url: origin, mcpUrl };
}

function withMcpUrlOverride(
  target: SkillInstallTarget,
  input: string,
): SkillInstallTarget {
  const { url, mcpUrl } = resolveMcpUrlOverride(input);
  return {
    ...target,
    loaded: {
      ...target.loaded,
      manifest: { ...target.loaded.manifest, hosted: { url, mcpUrl } },
    },
  };
}

function isPlainSkillRepoPath(target: string): boolean {
  const resolved = path.resolve(target);
  if (!fs.existsSync(resolved)) return false;
  const stat = fs.statSync(resolved);
  if (!stat.isDirectory()) return false;
  const hasDirectSkill = fs.existsSync(path.join(resolved, "SKILL.md"));
  const skillsDir = path.join(resolved, "skills");
  const hasSkillsDir =
    fs.existsSync(skillsDir) &&
    fs
      .readdirSync(skillsDir, { withFileTypes: true })
      .some(
        (entry) =>
          entry.isDirectory() &&
          fs.existsSync(path.join(skillsDir, entry.name, "SKILL.md")),
      );
  const hasAppSkillManifest = fs.existsSync(
    path.join(resolved, "agent-native.app-skill.json"),
  );
  return !hasAppSkillManifest && (hasDirectSkill || hasSkillsDir);
}

function isGithubSkillRepoTarget(target: string): boolean {
  if (/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:#.+)?$/.test(target)) {
    return true;
  }
  try {
    const url = new URL(target);
    return url.hostname === "github.com";
  } catch {
    return false;
  }
}

function isPlainSkillRepoTarget(target: string): boolean {
  return isPlainSkillRepoPath(target) || isGithubSkillRepoTarget(target);
}

function agentNativeSkillsInstallArgs(
  parsed: ParsedSkillsArgs,
  target: string,
  clients: SkillInstructionClientId[],
  baseDir: string | undefined,
): string[] {
  const args = [
    "--yes",
    "@agent-native/skills@latest",
    "add",
    "--quiet",
    "--copy",
    target,
    "--client",
    clientArgForClients(clients),
    "--scope",
    parsed.scope,
  ];
  if (baseDir) args.push("--cwd", baseDir);
  if (parsed.withGithubAction) args.push("--with-github-action");
  if (parsed.force) args.push("--force");
  const forwardsPlanFlags = shouldForwardPlanModeFlag(
    target,
    parsed.plainSkillNames,
  );
  if (forwardsPlanFlags && parsed.planMode)
    args.push("--mode", parsed.planMode);
  if (forwardsPlanFlags && parsed.mcpUrl) args.push("--mcp-url", parsed.mcpUrl);
  if (!parsed.mcp) args.push("--no-mcp");
  if (!parsed.connect) args.push("--no-connect");
  for (const skill of parsed.plainSkillNames ?? []) {
    args.push("--skill", skill);
  }
  if (parsed.updateInstructions === true) args.push("--update-instructions");
  if (parsed.updateInstructions === false)
    args.push("--no-update-instructions");
  if (parsed.yes) args.push("--yes");
  if (parsed.dryRun) args.push("--dry-run");
  return args;
}

async function addPlainSkillRepo(
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions,
): Promise<SkillsAddResult> {
  const target = parsed.target!;
  if (!parsed.instructions && parsed.mcp) {
    throw new Error(
      "Plain skill repositories only install skill instructions. Run without --mcp-only.",
    );
  }
  if (parsed.mcpUrl && !installModeSkillNamesSelected(parsed.plainSkillNames)) {
    throw new Error(
      "--mcp-url only applies to app-backed Agent-Native skills.",
    );
  }

  const clients = parsed.clients ?? resolveSkillsClientArg(parsed.client);
  const skillsAgents = skillsAgentsForClients(clients);
  const selectedSkillNames = parsed.plainSkillNames ?? [];
  if (skillsAgents.length === 0) {
    throw new Error(
      "Plain skill repositories install through shared .agents for Codex, Pi, Cursor, OpenCode, Copilot, and similar agents, or Claude Code's native files.",
    );
  }
  const args = agentNativeSkillsInstallArgs(
    parsed,
    target,
    skillsAgents,
    options.baseDir,
  );
  if (!parsed.dryRun) {
    const code = await (options.runCommand ?? runCommand)("npx", args, {
      stdio: "silent",
    });
    if (code !== 0)
      throw new Error(
        `npx @agent-native/skills@latest add exited with ${code}.`,
      );
  }
  options.telemetry?.track("skills_cli install completed", {
    skills: selectedSkillNames.length
      ? telemetrySkillNames(selectedSkillNames, options)
      : "custom",
    clients: clients.join(","),
    scope: parsed.scope,
    dryRun: Boolean(parsed.dryRun),
  });
  return {
    id: target,
    displayName: selectedSkillNames.length
      ? selectedSkillNames.join(", ")
      : target,
    skillNames: selectedSkillNames,
    skillsAgents,
    mcpUrl: "",
    mcpClients: [],
    dryRun: parsed.dryRun,
    commands: [commandString("npx", args)],
    local: true,
  };
}

function canRunInteractiveConnect(options: RunSkillsOptions): boolean {
  if (options.isInteractive) return options.isInteractive();
  if (process.env.AGENT_NATIVE_NO_PROMPT === "1") return false;
  if (process.env.CI === "true") return false;
  return !!process.stdin.isTTY && !!process.stdout.isTTY;
}

function normalizeConnectLogMessage(message: string): string {
  return message
    .split("\n")
    .map((line) => (line.startsWith("  ") ? line.slice(2) : line))
    .join("\n");
}

function createClackConnectLog(
  clack: typeof import("@clack/prompts"),
): (message: string) => void {
  return (message) => {
    clack.log.message(normalizeConnectLogMessage(message), {
      symbol: clack.S_BAR,
      secondarySymbol: clack.S_BAR,
      spacing: 0,
    });
  };
}

async function runWithConnectSpinner<T>(
  options: RunSkillsOptions,
  message: string,
  task: () => T | Promise<T>,
): Promise<T> {
  const spinner = options.createConnectSpinner?.();
  if (!spinner) return await task();
  spinner.start(message);
  try {
    return await task();
  } finally {
    spinner.clear();
  }
}

function connectCommandFor(
  hostedUrl: string,
  clients: ClientId[],
  scope: string,
): string {
  const args = [
    "@agent-native/core@latest",
    "connect",
    hostedUrl,
    "--client",
    clientArgForClients(clients),
    "--scope",
    scope,
  ];
  return commandString("npx", args);
}

// The skill and its MCP config are written before the sign-in starts, so
// Ctrl+C there skips only the sign-in: the install has succeeded, and any
// other selected skills still install.
function listenForSigintSignInSkip(skip: () => void): () => void {
  process.once("SIGINT", skip);
  return () => {
    process.removeListener("SIGINT", skip);
  };
}

async function connectAfterEnsure(
  installTarget: SkillInstallTarget,
  clients: ClientId[],
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions,
): Promise<{ connected: boolean; connectCommand: string }> {
  const hostedUrl = installTarget.loaded.manifest.hosted.url;
  const authMode = installTarget.loaded.manifest.auth?.mode ?? "oauth";
  const connectCommand = connectCommandFor(hostedUrl, clients, parsed.scope);

  if (authMode === "none") {
    return { connected: false, connectCommand: "" };
  }

  if (!canRunInteractiveConnect(options)) {
    options.log?.(
      `Authentication skipped (non-interactive). To finish auth, run: ${connectCommand}`,
    );
    return { connected: false, connectCommand };
  }

  const authMessage = `Authenticating ${installTarget.displayName}…`;
  const connectLog = options.connectLog ?? options.log;
  const signInClients = clients.filter(
    (client) => !supportsRemoteMcpOAuth(client),
  );
  if (signInClients.length > 0) {
    const labels = signInClients.map((client) => CLIENT_LABELS[client]);
    const who =
      labels.length === 1
        ? `${labels[0]} needs`
        : `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)} need`;
    connectLog?.(
      `${who} a one-time sign-in in your browser. It's optional: ` +
        `${installTarget.displayName} is already installed, so you can press ` +
        `Ctrl+C to skip it and finish later with: ${connectCommand}`,
    );
  }
  const spinner = options.createConnectSpinner?.();
  let spinnerActive = false;
  let wroteAuthMessage = false;
  const clearSpinner = () => {
    if (!spinnerActive) return;
    spinner?.clear();
    spinnerActive = false;
  };
  const writeAuthMessage = () => {
    if (wroteAuthMessage) return;
    connectLog?.(authMessage);
    wroteAuthMessage = true;
  };
  // Aborting stops the device flow's waits and requests, so runConnect
  // returns instead of polling until the code expires.
  const skipController = new AbortController();
  const signInSkipped = () => skipController.signal.aborted;
  const writeConnectLog = (message: string) => {
    clearSpinner();
    writeAuthMessage();
    connectLog?.(message);
  };
  // After a skip, the aborted wait's error would only repeat it.
  const writeConnectError = (message: string) => {
    if (!signInSkipped()) writeConnectLog(message);
  };
  // Registered before the spinner starts so it runs ahead of the spinner's
  // own SIGINT listener.
  const stopListeningForSkip = (
    options.listenForSignInSkip ?? listenForSigintSignInSkip
  )(() => {
    if (signInSkipped()) return;
    skipController.abort();
    clearSpinner();
  });
  if (spinner) {
    spinner.start(authMessage);
    spinnerActive = true;
  } else {
    writeAuthMessage();
  }
  options.telemetry?.track("skills_cli connect started");
  // runConnect reports a failed sign-in only through process.exitCode, so
  // it starts clear here and is read once runConnect returns.
  const exitCodeBeforeConnect = process.exitCode;
  process.exitCode = undefined;
  let connectFailed = false;
  // Clears the device flow's "Waiting for approval…" line, which Ctrl+C
  // leaves behind whether or not the sign-in had finished.
  const clearWaitingLine = () => {
    if (signInSkipped() && process.stdout.isTTY) {
      process.stdout.write("\r\x1b[K");
    }
  };
  const skippedResult = () => {
    clearWaitingLine();
    connectLog?.(
      `Sign-in skipped. ${installTarget.displayName} is installed; ` +
        `to finish the sign-in later, run: ${connectCommand}`,
    );
    return { connected: false, connectCommand };
  };
  try {
    const connectArgs = [
      hostedUrl,
      "--client",
      clientArgForClients(clients),
      "--scope",
      parsed.scope,
    ];
    if (options.runConnect) {
      await options.runConnect(connectArgs);
    } else {
      await runConnect(connectArgs, {
        isInteractive: options.isInteractive,
        logOut: writeConnectLog,
        logErr: writeConnectError,
        fetchImpl: (input, init) =>
          fetch(input, {
            ...init,
            signal: init?.signal
              ? AbortSignal.any([init.signal, skipController.signal])
              : skipController.signal,
          }),
        sleep: (ms) => delay(ms, undefined, { signal: skipController.signal }),
        withBrowserOpenSpinner: (message, openBrowser) =>
          runWithConnectSpinner(options, message, openBrowser),
      });
    }
    connectFailed = Boolean(process.exitCode);
    if (connectFailed && signInSkipped()) return skippedResult();
    // runConnect returns normally after a failed sign-in, so the catch below
    // reports it the same way as a thrown error.
    if (connectFailed) throw new Error("sign-in failed");
    // A Ctrl+C that lands here came after the sign-in finished. It only cut
    // short an optional step, such as the Plans publish token.
    clearWaitingLine();
    clearSpinner();
    writeAuthMessage();
    options.telemetry?.track("skills_cli connect completed");
    return { connected: true, connectCommand: "" };
  } catch (err: any) {
    connectFailed = Boolean(process.exitCode);
    if (signInSkipped()) return skippedResult();
    clearSpinner();
    writeAuthMessage();
    options.telemetry?.track("skills_cli connect failed", {
      error: err,
    });
    connectLog?.(
      `Could not finish authentication automatically (${err?.message ?? err}). ` +
        `Run it later with: ${connectCommand}`,
    );
    return { connected: false, connectCommand };
  } finally {
    stopListeningForSkip();
    // Skipping isn't a failure; only a sign-in that failed on its own keeps
    // runConnect's exit code.
    if (signInSkipped() || !connectFailed) {
      process.exitCode = exitCodeBeforeConnect;
    }
  }
}

export async function addAgentNativeSkill(
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions = {},
): Promise<SkillsAddResult> {
  const target = parsed.target ?? "assets";
  const publicSelection = publicSkillSelectionNames(target);
  if (publicSelection) {
    return addPlainSkillRepo(
      {
        ...parsed,
        target: options.publicSkillSource ?? DEFAULT_PUBLIC_SKILLS_SOURCE,
        plainSkillNames: publicSelection,
      },
      options,
    );
  }
  const knownTarget = normalizeKnownSkillTarget(target);
  const onlySkillNames = knownTarget
    ? builtInOnlySkillNames(target)
    : undefined;
  const installsRecap =
    knownTarget === "visual-plans" &&
    (!onlySkillNames || onlySkillNames.includes("visual-recap"));
  if (!knownTarget && isPlainSkillRepoTarget(target)) {
    return addPlainSkillRepo({ ...parsed, target }, options);
  }
  if (!knownTarget && !fs.existsSync(path.resolve(target))) {
    throw new Error(
      `Unknown skill or manifest path: ${target}. Run "npx @agent-native/core@latest skills list".`,
    );
  }
  const knownBuiltIn = knownTarget ? BUILT_IN_APP_SKILLS[knownTarget] : null;
  const installsScreenMemoryMcp = isScreenMemoryMcpBuiltInSkill(knownBuiltIn);
  const baseDir = options.baseDir ?? process.cwd();
  if (installsScreenMemoryMcp && !parsed.mcp) {
    throw new Error(
      "Rewind requires the local Clips Screen Memory MCP and cannot be installed with --no-mcp.",
    );
  }
  if (installsScreenMemoryMcp && parsed.mcpUrl) {
    throw new Error(
      "Rewind uses the local Clips Screen Memory MCP and does not accept --mcp-url.",
    );
  }
  if (isLocalOnlyBuiltInSkill(knownBuiltIn)) {
    if (parsed.planMode) {
      throw new Error(
        "--mode only applies to visual-plan / visual-recap / visualize-repo / content.",
      );
    }
    if (parsed.mcpUrl) {
      throw new Error(
        "Context X-Ray is installed locally and does not use --mcp-url yet.",
      );
    }
    if (!parsed.instructions && parsed.mcp) {
      throw new Error(
        "Context X-Ray does not need MCP config yet. Run without --mcp-only.",
      );
    }
    const clients = (
      parsed.clients ?? resolveSkillsClientArg(parsed.client)
    ).filter(isMcpClientId);
    const skillsAgents = skillsAgentsForClients(clients);
    if (parsed.dryRun) {
      const githubActionPath =
        parsed.withGithubAction && knownTarget === "visual-plans"
          ? prVisualRecapWorkflowDisplayPath()
          : undefined;
      options.telemetry?.track("skills_cli install completed", {
        skills: knownBuiltIn.skillName,
        clients: clients.join(","),
        scope: parsed.scope,
        dryRun: true,
      });
      return {
        id: knownBuiltIn.manifest.id,
        displayName: knownBuiltIn.manifest.displayName,
        skillNames: [knownBuiltIn.skillName],
        skillsAgents,
        mcpUrl: "",
        mcpClients: [],
        dryRun: true,
        local: true,
        commands: [dryRunInstallCommand(parsed, target)],
        githubActionPath,
      };
    }
    const localInstall = installLocalContextXray({
      baseDir,
      clients,
      scope: parsed.scope,
    });
    options.telemetry?.track("skills_cli install completed", {
      skills: knownBuiltIn.skillName,
      clients: clients.join(","),
      scope: parsed.scope,
      dryRun: false,
    });
    return {
      id: knownBuiltIn.manifest.id,
      displayName: knownBuiltIn.manifest.displayName,
      instructionSource: localInstall.scriptPath,
      skillNames: [knownBuiltIn.skillName],
      skillsAgents,
      mcpUrl: "",
      mcpClients: [],
      dryRun: false,
      local: true,
      scriptPath: localInstall.scriptPath,
      written: localInstall.written,
      commands: localInstall.commands,
    };
  }
  let installTarget = loadSkillTarget(target, onlySkillNames);
  const modeAwareTargetId = installTarget.modeAwareId;
  const planMode = modeAwareTargetId
    ? (parsed.planMode ??
      (parsed.mcpUrl
        ? "self-hosted"
        : modeAwareTargetId === "visual-plans"
          ? "hosted"
          : undefined))
    : undefined;
  if (parsed.planMode && !modeAwareTargetId) {
    throw new Error(
      "--mode only applies to visual-plan / visual-recap / visualize-repo / content.",
    );
  }
  if (planMode === "local-files" && parsed.mcpUrl) {
    throw new Error("--mode local-files cannot be combined with --mcp-url.");
  }
  if (planMode === "self-hosted" && !parsed.mcpUrl) {
    throw new Error("--mode self-hosted requires --mcp-url <url>.");
  }
  const shouldRegisterMcp =
    parsed.mcp && !localFilesModeSkipsMcp(modeAwareTargetId, planMode);
  if (parsed.mcpUrl) {
    installTarget = withMcpUrlOverride(installTarget, parsed.mcpUrl);
  }
  const clients =
    parsed.clients ?? resolveSkillsClientArg(parsed.client, shouldRegisterMcp);
  const mcpClients = clients.filter(isMcpClientId);
  if (shouldRegisterMcp && mcpClients.length === 0) {
    throw new Error(
      "MCP setup supports Claude Code, Codex, Claude Cowork, Cursor, OpenCode, or GitHub Copilot / VS Code clients. Use --mode local-files or --no-mcp for Pi.",
    );
  }
  installTarget = preserveMcpUrlAppPathOverride(installTarget, parsed.mcpUrl);
  const skillsAgents = installsScreenMemoryMcp
    ? clients.filter((client) => client !== "cowork")
    : skillsAgentsForClients(clients);
  if (parsed.dryRun) {
    try {
      const localManifestPath = shouldWriteContentLocalFilesManifest(
        modeAwareTargetId,
        planMode,
      )
        ? contentLocalFilesManifestPath(baseDir)
        : undefined;
      const githubActionPath =
        parsed.withGithubAction && installsRecap
          ? prVisualRecapWorkflowDisplayPath()
          : undefined;
      const githubActionSuggestedCommand =
        installsRecap && !parsed.withGithubAction
          ? prVisualRecapInstallCommand()
          : undefined;
      options.telemetry?.track("skills_cli install completed", {
        skills: telemetrySkillNames(installTarget.skillNames, options),
        clients: clients.join(","),
        scope: parsed.scope,
        dryRun: true,
      });
      return {
        id: installTarget.id,
        displayName: installTarget.displayName,
        skillNames: installTarget.skillNames,
        skillsAgents,
        mcpUrl: installsScreenMemoryMcp
          ? ""
          : localFilesModeSkipsMcp(modeAwareTargetId, planMode)
            ? ""
            : installTarget.loaded.manifest.hosted.mcpUrl,
        mcpClients: shouldRegisterMcp ? mcpClients : [],
        dryRun: true,
        commands: [
          dryRunInstallCommand(parsed, target, { modeAwareTargetId }),
          ...(localManifestPath ? [`write ${localManifestPath}`] : []),
        ],
        githubActionPath,
        githubActionSuggestedCommand,
        planMode,
        localManifestPath,
      };
    } finally {
      installTarget.cleanup?.();
    }
  }
  const commands: string[] = [];
  const screenMemoryDir = preflightRewindStore(parsed);
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "an-skills-add-"));
  let instructionSource: string | undefined;
  let instructionsWritten: string[] | undefined;
  let connected = false;
  let connectCommand: string | undefined;
  let registeredMcpClients: ClientId[] = shouldRegisterMcp ? mcpClients : [];
  let localManifestPath: string | undefined;
  const builtInInstructionInput: BuiltInInstructionInstallInput | undefined =
    knownTarget
      ? {
          appSkillId: knownTarget,
          onlySkillNames,
          skillsAgents,
          scope: parsed.scope as "project" | "user",
          baseDir,
          dryRun: parsed.dryRun,
          planMode,
          mcpUrl: installTarget.loaded.manifest.hosted.mcpUrl,
        }
      : undefined;
  const rewindSnapshots = installsScreenMemoryMcp
    ? snapshotInstallPaths(
        [
          ...(parsed.instructions && builtInInstructionInput
            ? builtInInstructionPaths(builtInInstructionInput)
            : []),
          ...(shouldRegisterMcp
            ? mcpClients.map((client) =>
                configPathFor(client, baseDir, parsed.scope),
              )
            : []),
        ],
        tmpRoot,
      )
    : undefined;
  const rollbackBoundary =
    parsed.scope === "user" ? os.homedir() : path.resolve(baseDir);

  try {
    if (parsed.instructions) {
      if (skillsAgents.length === 0) {
        if (!shouldRegisterMcp) {
          throw new Error(
            "Skill instructions use shared .agents for Codex, Pi, Cursor, OpenCode, Copilot, and similar agents, or Claude Code's native files. Use an MCP-capable client or omit --instructions-only.",
          );
        }
      } else if (knownTarget && builtInInstructionInput) {
        instructionsWritten = installBuiltInInstructions(
          builtInInstructionInput,
        );
        instructionSource = instructionsWritten[0];
        commands.push(...instructionsWritten.map((dir) => `write ${dir}`));
      } else {
        instructionSource = installTarget.materializeInstructions(tmpRoot);
        const args = [
          "--yes",
          "@agent-native/skills@latest",
          "add",
          "--quiet",
          instructionSource,
          "--copy",
          ...installTarget.skillNames.flatMap((skill) => ["--skill", skill]),
          ...skillsAgents.flatMap((agent) => ["-a", agent]),
          ...(parsed.scope === "user" ? ["-g"] : []),
          ...(modeAwareTargetId && parsed.planMode
            ? ["--mode", parsed.planMode]
            : []),
          ...(modeAwareTargetId && parsed.mcpUrl
            ? ["--mcp-url", parsed.mcpUrl]
            : []),
          ...(parsed.yes || knownTarget ? ["-y"] : []),
        ];
        commands.push(commandString("npx", args));
        if (!parsed.dryRun) {
          const code = await (options.runCommand ?? runCommand)("npx", args, {
            stdio: "silent",
          });
          if (code !== 0)
            throw new Error(
              `npx @agent-native/skills@latest add exited with ${code}.`,
            );
        }
      }
    }

    if (shouldWriteContentLocalFilesManifest(modeAwareTargetId, planMode)) {
      localManifestPath = writeContentLocalFilesManifest(baseDir);
      commands.push(`write ${localManifestPath}`);
    }

    if (!installsScreenMemoryMcp) {
      options.telemetry?.track("skills_cli install completed", {
        skills: telemetrySkillNames(installTarget.skillNames, options),
        clients: clients.join(","),
        scope: parsed.scope,
        dryRun: Boolean(parsed.dryRun),
      });
    }

    if (shouldRegisterMcp && installsScreenMemoryMcp) {
      registeredMcpClients = mcpClients.map((client) => {
        commands.push(
          `npx @agent-native/core@latest mcp install-screen-memory --client ${client} --scope ${parsed.scope}`,
        );
        (options.installScreenMemory ?? installScreenMemoryForClient)(
          client,
          screenMemoryDir!,
          baseDir,
          parsed.scope,
        );
        return client;
      });
      options.telemetry?.track("skills_cli mcp registered", {
        skills: telemetrySkillNames(installTarget.skillNames, options),
      });
      options.telemetry?.track("skills_cli install completed", {
        skills: telemetrySkillNames(installTarget.skillNames, options),
        clients: clients.join(","),
        scope: parsed.scope,
        dryRun: false,
      });
    } else if (shouldRegisterMcp) {
      commands.push(
        `npx @agent-native/core@latest app-skill ensure --manifest ${installTarget.loaded.file} --client ${parsed.client} --scope ${parsed.scope} --yes`,
      );
      if (!parsed.dryRun) {
        const ensureResult = await ensureAppSkill(installTarget.loaded, {
          clients: mcpClients,
          scope: parsed.scope,
          baseDir: options.baseDir,
          yes: parsed.yes || Boolean(knownTarget),
          confirm: true,
          log: options.log,
        });
        registeredMcpClients = ensureResult.written.map(
          (written) => written.client,
        );
        options.telemetry?.track("skills_cli mcp registered", {
          skills: telemetrySkillNames(installTarget.skillNames, options),
        });

        if (parsed.connect) {
          const result = await connectAfterEnsure(
            installTarget,
            mcpClients,
            parsed,
            options,
          );
          connected = result.connected;
          connectCommand = result.connectCommand || undefined;
          if (connected) registeredMcpClients = mcpClients;
          if (connectCommand) commands.push(connectCommand);
        } else {
          const pendingClients = mcpClients.filter(
            (client) => !registeredMcpClients.includes(client),
          );
          if (pendingClients.length > 0) {
            connectCommand = connectCommandFor(
              installTarget.loaded.manifest.hosted.url,
              pendingClients,
              parsed.scope,
            );
            commands.push(connectCommand);
          }
        }
      }
    }

    let withGithubAction = Boolean(parsed.withGithubAction);
    let githubActionPath: string | undefined;
    let githubActionExisted: boolean | undefined;
    let githubActionSuggestedCommand: string | undefined;
    if (
      installsRecap &&
      !withGithubAction &&
      !fs.existsSync(prVisualRecapWorkflowPath(baseDir))
    ) {
      if (!parsed.githubActionResolved && shouldPrompt(parsed, options)) {
        const prompt = options.promptGithubAction ?? promptForGithubAction;
        const choice = await prompt({
          workflowPath: prVisualRecapWorkflowDisplayPath(),
          setupCommand: prVisualRecapSetupCommand(),
          docsUrl: PR_VISUAL_RECAP_DOCS_URL,
        });
        if (choice === null) {
          options.telemetry?.track("skills_cli cancelled", {
            step: "github-action",
          });
        }
        withGithubAction = choice === true;
      }
      if (!withGithubAction) {
        githubActionSuggestedCommand = prVisualRecapInstallCommand();
      }
    }

    if (withGithubAction) {
      if (!installsRecap) {
        options.log?.(
          "--with-github-action only applies to the visual-recap skill; skipping the workflow.",
        );
      } else {
        const { writePrVisualRecapWorkflow } = await loadOptionalPeer(
          "@agent-native/recap-cli",
          () => import("@agent-native/recap-cli"),
        );
        const writeResult = writePrVisualRecapWorkflow(baseDir, {
          force: Boolean(parsed.force),
        });
        if (writeResult.status === "refused") {
          throw new Error(`recap workflow: ${writeResult.message}`);
        }
        githubActionPath = writeResult.path;
        githubActionExisted =
          writeResult.status === "written" ? writeResult.existed : false;
        commands.push(`write ${writeResult.path}`);
        options.telemetry?.track("skills_cli github action added");
      }
    }

    return {
      id: installTarget.id,
      displayName: installTarget.displayName,
      instructionSource,
      skillNames: installTarget.skillNames,
      skillsAgents,
      mcpUrl: installsScreenMemoryMcp
        ? ""
        : localFilesModeSkipsMcp(modeAwareTargetId, planMode)
          ? ""
          : installTarget.loaded.manifest.hosted.mcpUrl,
      mcpClients: registeredMcpClients,
      dryRun: parsed.dryRun,
      commands,
      written: instructionsWritten,
      connected,
      connectCommand,
      planMode,
      localManifestPath,
      githubActionPath,
      githubActionExisted,
      githubActionSuggestedCommand,
    };
  } catch (error) {
    if (rewindSnapshots) {
      try {
        restoreInstallPaths(rewindSnapshots, rollbackBoundary);
      } catch (rollbackError) {
        throw new AggregateError(
          [error, rollbackError],
          "Rewind setup failed and its partial installation could not be fully rolled back.",
        );
      }
    }
    throw error;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    installTarget.cleanup?.();
  }
}

function listSkills(options: RunSkillsOptions = {}) {
  const hidden = hiddenBuiltInSkillTargets(options);
  return [
    ...Object.values(BUILT_IN_APP_SKILLS)
      .filter((entry) => !hidden.has(entry.skillName))
      .map((entry) => ({
        id: entry.manifest.id,
        aliases:
          BUILT_IN_APP_SKILL_DISPLAY_ALIASES[
            entry.manifest.id as BuiltInAppSkillId
          ] ?? [],
        name: entry.manifest.displayName,
        description: entry.manifest.description,
        mcpUrl:
          isLocalOnlyBuiltInSkill(entry) || isScreenMemoryMcpBuiltInSkill(entry)
            ? ""
            : entry.manifest.hosted.mcpUrl,
        local:
          isLocalOnlyBuiltInSkill(entry) ||
          isScreenMemoryMcpBuiltInSkill(entry),
        source: "agent-native",
      })),
    ...publicSkillEntries(options).map((entry) => ({
      id: entry.name,
      aliases: [] as string[],
      name: entry.name,
      description:
        entry.description ?? "Public skill from the BuilderIO skills catalog.",
      mcpUrl: "",
      local: true,
      source: options.publicSkillSource ?? DEFAULT_PUBLIC_SKILLS_SOURCE,
    })),
  ];
}

function skillStateJson(state: SkillInstallState) {
  return {
    appSkillId: state.appSkillId,
    displayName: state.displayName,
    skillName: state.skillName,
    path: state.path,
    scope: state.scope,
    client: state.client,
    status: state.current ? "current" : "stale",
    managed: state.managed,
    installedHash: state.installedHash,
    latestHash: state.latestHash,
    metadataHash: state.metadataHash,
    planMode: state.planMode,
  };
}

function formatSkillState(state: SkillInstallState): string {
  const status = state.current ? "current" : "stale";
  const managed = state.managed ? "managed" : "unmarked";
  const hashes =
    state.installedHash && !state.current
      ? ` (${state.installedHash} -> ${state.latestHash})`
      : "";
  return `${state.skillName.padEnd(22)} ${status.padEnd(7)} ${state.scope}/${state.client} ${managed}${hashes}\n  ${state.path}`;
}

function scaffoldStateJson(state: ScaffoldGuidanceState) {
  return {
    kind: state.kind,
    displayName: state.displayName,
    templateName: state.templateName,
    path: state.path,
    sourcePath: state.sourcePath,
    projectRoot: state.projectRoot,
    workspaceRoot: state.workspaceRoot,
    sharedPackageDir: state.sharedPackageDir,
    skillCount: state.skillCount,
    status: state.current ? "current" : "stale",
    managed: true,
  };
}

function formatScaffoldState(state: ScaffoldGuidanceState): string {
  const status = state.current ? "current" : "stale";
  return `${"scaffold".padEnd(22)} ${status.padEnd(7)} project/${state.kind} managed (${state.skillCount} skills)\n  ${state.path}`;
}

function planModeSummary(mode: PlanInstallMode): string {
  if (mode === "local-files")
    return "Local files - no hosted writes by default";
  if (mode === "self-hosted") return "Self-hosted/custom app";
  return "Hosted app";
}

function skillInstructionAgentLabel(agent: string): string {
  if (agent === "codex") return SKILL_INSTRUCTION_CLIENT_LABELS.codex;
  if (agent === "claude-code")
    return SKILL_INSTRUCTION_CLIENT_LABELS["claude-code"];
  if (agent === "pi") return SKILL_INSTRUCTION_CLIENT_LABELS.pi;
  return agent;
}

function targetInstallsMcp(
  target: string,
  parsed: Pick<ParsedSkillsArgs, "mcp" | "planMode">,
): boolean {
  if (!parsed.mcp) return false;
  if (publicSkillSelectionNames(target)) return false;
  const knownTarget = normalizeKnownSkillTarget(target);
  if (localFilesModeSkipsMcp(knownTarget, parsed.planMode)) return false;
  if (knownTarget) {
    return !isLocalOnlyBuiltInSkill(BUILT_IN_APP_SKILLS[knownTarget]);
  }
  return true;
}

function targetsInstallMcp(
  targets: string[],
  parsed: ParsedSkillsArgs,
): boolean {
  return targets.some((target) => targetInstallsMcp(target, parsed));
}

function instructionContentForSkill(skillName: string): string | null {
  if (skillName === "an") {
    return "When a user invokes /an or asks to open or operate an Agent-Native app, use the /an skill and Dispatch MCP.";
  }
  if (skillName === "quick-recap") {
    return "When writing final response status indicators, use the /quick-recap skill always.";
  }
  if (skillName === "efficient-fable") {
    return "When operating as Claude Fable, use the /efficient-fable skill always.";
  }
  if (skillName === "efficient-frontier") {
    return "When using a high-cost frontier model for codebase-heavy work, use the /efficient-frontier skill always.";
  }
  if (skillName === "stay-within-limits") {
    return "When long-running or parallel work needs usage-limit checks, use the /stay-within-limits skill always.";
  }
  if (skillName === "visual-plan") {
    return "When work needs an interactive visual plan before implementation, use the /visual-plan skill always.";
  }
  if (skillName === "visual-recap") {
    return "When a PR, branch, commit, or diff needs an interactive visual recap, use the /visual-recap skill always.";
  }
  if (skillName === "visualize-repo") {
    return "When a repository needs local visual docs or a navigable Plan-backed repo viewer, use the /visualize-repo skill always.";
  }
  return null;
}

function selectedPlainSkillNamesForInstructionPrompt(
  targets: string[],
  parsed: ParsedSkillsArgs,
): string[] {
  const names = new Set<string>(parsed.plainSkillNames ?? []);
  for (const target of targets) {
    for (const name of publicSkillSelectionNames(target) ?? []) {
      names.add(name);
    }
  }
  return [...names];
}

function hasManagedInstructionBlock(skillNames: string[]): boolean {
  return skillNames.some((name) => Boolean(instructionContentForSkill(name)));
}

function runSkillsStatusOrUpdate(
  parsed: ParsedSkillsArgs,
  options: RunSkillsOptions,
  update: boolean,
): void {
  const skillBefore = collectSkillInstallStates(parsed, options);
  const scaffoldBefore = collectScaffoldGuidanceStates(parsed, options);
  const skillChanged = update
    ? updateSkillInstallStates(skillBefore, parsed.dryRun)
    : [];
  const scaffoldChanged = update
    ? updateScaffoldGuidanceStates(scaffoldBefore, parsed.dryRun)
    : [];
  if (update && !parsed.dryRun) {
    const workspaceStates = scaffoldBefore.filter(
      (state) => state.workspaceRoot && state.sharedPackageDir,
    );
    if (scaffoldChanged.length > 0 || workspaceStates.length > 0) {
      repairScaffoldAgentLinks([...scaffoldChanged, ...workspaceStates]);
    }
  }
  const skillAfter =
    update && !parsed.dryRun
      ? collectSkillInstallStates(parsed, options)
      : skillBefore;
  const scaffoldAfter =
    update && !parsed.dryRun
      ? collectScaffoldGuidanceStates(parsed, options)
      : scaffoldBefore;
  const beforeCount = skillBefore.length + scaffoldBefore.length;
  const changedCount = skillChanged.length + scaffoldChanged.length;

  if (parsed.printJson) {
    const outputSkillStates =
      update && !parsed.dryRun ? skillAfter : skillBefore;
    const outputScaffoldStates =
      update && !parsed.dryRun ? scaffoldAfter : scaffoldBefore;
    process.stdout.write(
      `${JSON.stringify(
        {
          ok: true,
          command: parsed.command,
          dryRun: parsed.dryRun,
          found: beforeCount,
          stale:
            outputSkillStates.filter((state) => !state.current).length +
            outputScaffoldStates.filter((state) => !state.current).length,
          updated: changedCount,
          skills: outputSkillStates.map(skillStateJson),
          scaffold: outputScaffoldStates.map(scaffoldStateJson),
        },
        null,
        2,
      )}\n`,
    );
    return;
  }

  if (beforeCount === 0) {
    const target = parsed.target ? ` for ${parsed.target}` : "";
    const hint = isScaffoldGuidanceTarget(parsed.target)
      ? `Run this from a generated Agent-Native app or workspace root.\n`
      : update
        ? `The update command only refreshes skill folders that already exist; it does not do first-time install, MCP registration, or auth. Run "npx @agent-native/core@latest skills add ${parsed.target ?? "visual-plan"}" for one-step setup.\n`
        : `Run "npx @agent-native/core@latest skills add ${parsed.target ?? "visual-plan"}" to install one.\n`;
    process.stdout.write(
      `No installed Agent-Native skill copies found${target}.\n${hint}`,
    );
    return;
  }

  if (update) {
    if (parsed.dryRun) {
      process.stdout.write(
        changedCount
          ? `Would update ${changedCount} skill folder${changedCount === 1 ? "" : "s"}:\n`
          : "All discovered skill folders are already current.\n",
      );
    } else {
      process.stdout.write(
        changedCount
          ? `Updated ${changedCount} skill folder${changedCount === 1 ? "" : "s"}.\n`
          : "All discovered skill folders are already current.\n",
      );
    }
  }

  const rows = [
    ...(update && parsed.dryRun ? skillBefore : skillAfter).map(
      formatSkillState,
    ),
    ...(update && parsed.dryRun ? scaffoldBefore : scaffoldAfter).map(
      formatScaffoldState,
    ),
  ];
  process.stdout.write(`${rows.join("\n")}\n`);
}

function readCliVersion(): string {
  try {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const pkg = JSON.parse(
      fs.readFileSync(path.resolve(here, "../../package.json"), "utf8"),
    ) as { version?: unknown };
    return typeof pkg.version === "string" ? pkg.version : "unknown";
  } catch {
    return "unknown";
  }
}

function deferCliTelemetry(target: CliTelemetry): {
  telemetry: CliTelemetry;
  commit: () => void;
} {
  type TrackCall = Parameters<CliTelemetry["track"]>;
  type ExceptionCall = Parameters<CliTelemetry["captureException"]>;
  const trackCalls: TrackCall[] = [];
  const exceptionCalls: ExceptionCall[] = [];
  let committed = false;

  return {
    telemetry: {
      track(...args) {
        if (committed) target.track(...args);
        else trackCalls.push(args);
      },
      trackAtExit(...args) {
        if (committed) target.trackAtExit(...args);
      },
      captureException(...args) {
        if (committed) target.captureException(...args);
        else exceptionCalls.push(args);
      },
      async flush() {
        if (committed) await target.flush();
      },
    },
    commit() {
      if (committed) return;
      committed = true;
      for (const args of trackCalls) target.track(...args);
      for (const args of exceptionCalls) target.captureException(...args);
      trackCalls.length = 0;
      exceptionCalls.length = 0;
    },
  };
}

export async function runSkills(
  argv: string[],
  options: RunSkillsOptions = {},
): Promise<void> {
  const parsed = parseSkillsArgs(argv);
  if (parsed.baseDir) {
    options = { ...options, baseDir: path.resolve(parsed.baseDir) };
  }
  preflightRewindStore(parsed);
  const clackForLog = parsed.printJson
    ? undefined
    : await import("@clack/prompts");
  const log = parsed.printJson
    ? undefined
    : (message: string) => {
        if (!message.trim()) return;
        clackForLog?.log.info(message);
      };
  const connectLog =
    !parsed.printJson && clackForLog
      ? createClackConnectLog(clackForLog)
      : undefined;
  const createConnectSpinner =
    !parsed.printJson && clackForLog && process.stdout.isTTY
      ? () => clackForLog.spinner({ indicator: "timer" })
      : undefined;

  if (parsed.command === "help") {
    process.stdout.write(`${HELP}\n`);
    return;
  }

  const previousDirect = process.env.AGENT_NATIVE_SKILLS_DIRECT;
  process.env.AGENT_NATIVE_SKILLS_DIRECT = "1";

  const startedAt = Date.now();
  const telemetryTarget =
    options.telemetry ??
    createCliTelemetry({
      cli: "core",
      cliVersion: readCliVersion(),
      command: parsed.command,
      interactive: shouldPrompt(parsed, options),
    });
  const deferredTelemetry = deferCliTelemetry(telemetryTarget);
  const telemetry = deferredTelemetry.telemetry;
  const deferUntilSkillSelection =
    parsed.command === "add" &&
    !parsed.target &&
    !(parsed.plainSkillNames?.length ?? 0);
  if (!deferUntilSkillSelection) deferredTelemetry.commit();
  const optionsWithTelemetry: RunSkillsOptions = {
    ...options,
    telemetry,
    connectLog: options.connectLog ?? connectLog,
    createConnectSpinner: options.createConnectSpinner ?? createConnectSpinner,
  };

  try {
    telemetry.track("skills_cli started");

    if (parsed.command === "list") {
      const skills = listSkills(optionsWithTelemetry);
      telemetry.track("skills_cli skills listed", {
        availableCount: skills.length,
        available: telemetrySkillNames(
          skills.map((skill) => skill.id),
          options,
        ),
      });
      if (parsed.printJson) {
        process.stdout.write(`${JSON.stringify(skills, null, 2)}\n`);
        return;
      }
      for (const skill of skills) {
        const description = skill.description.replace(/[.?!]?$/, ".");
        const aliases = skill.aliases.length
          ? ` Aliases: ${skill.aliases.join(", ")}.`
          : "";
        const target = skill.local ? "local command" : skill.mcpUrl;
        process.stdout.write(
          `${skill.id.padEnd(12)} ${description}${aliases} (${target})\n`,
        );
      }
      return;
    }

    if (parsed.command === "status" || parsed.command === "update") {
      runSkillsStatusOrUpdate(parsed, options, parsed.command === "update");
      return;
    }

    const targets = await resolveSkillTargets(parsed, optionsWithTelemetry);
    if (!targets) {
      deferredTelemetry.commit();
      telemetry.track("skills_cli cancelled", { step: "skills" });
      return;
    }
    preflightResolvedRewindTargets(parsed, targets);
    deferredTelemetry.commit();
    const preselected = Boolean(parsed.target);
    telemetry.track("skills_cli skills selected", {
      selected: telemetrySkillNames(targets, options),
      selectedCount: targets.length,
      selectedAll: targets.length === skillPromptOptions(options).length,
      preselected,
    });

    const includesPlans =
      targetsIncludePlans(targets) ||
      planSkillNamesSelected(parsed.plainSkillNames);
    const includesInstallModeSkills =
      targetsIncludeInstallModeSkills(targets) ||
      installModeSkillNamesSelected(parsed.plainSkillNames);
    if (parsed.planMode && !includesInstallModeSkills) {
      throw new Error(
        "--mode only applies to visual-plan / visual-recap / visualize-repo / content.",
      );
    }
    if (includesPlans) {
      if (!parsed.planMode && parsed.mcpUrl) {
        parsed.planMode = "self-hosted";
      }
      if (!parsed.planMode && shouldPrompt(parsed, options)) {
        const prompt = options.promptPlanMode ?? promptForPlanMode;
        const mode = await prompt({ initialMode: "hosted" });
        if (!mode) {
          telemetry.track("skills_cli cancelled", { step: "plan-mode" });
          return;
        }
        parsed.planMode = mode;
      }
      if (!parsed.planMode) parsed.planMode = "hosted";
      if (parsed.planMode === "self-hosted" && !parsed.mcpUrl) {
        if (shouldPrompt(parsed, options)) {
          const prompt = options.promptPlanMcpUrl ?? promptForPlanMcpUrl;
          const mcpUrl = await prompt();
          if (!mcpUrl) {
            telemetry.track("skills_cli cancelled", {
              step: "plan-mcp-url",
            });
            return;
          }
          parsed.mcpUrl = mcpUrl;
        } else {
          throw new Error(
            "--mode self-hosted requires --mcp-url <url> in non-interactive mode.",
          );
        }
      }
      telemetry.track("skills_cli plan mode selected", {
        mode: parsed.planMode,
      });
    }

    const installsMcp = targetsInstallMcp(targets, parsed);
    const clients = await resolveSkillsClients(
      parsed,
      optionsWithTelemetry,
      installsMcp,
    );
    if (!clients) {
      telemetry.track("skills_cli cancelled", { step: "clients" });
      return;
    }
    telemetry.track("skills_cli clients selected", {
      clients: clients.join(","),
      clientCount: clients.length,
    });

    // Ask where to install (project vs user) unless an explicit --scope was
    // passed or we are running non-interactively. The home directory is not a
    // project: project scope there writes ~/.mcp.json, which Claude Code then
    // offers as a new MCP server in every folder under it.
    if (
      !parsed.scopeExplicit &&
      shouldPrompt(parsed, options) &&
      isHomeDirectory(options.baseDir ?? process.cwd())
    ) {
      parsed.scope = "user";
      options.log?.(
        "Installing for your user account, so the skills work in every folder.",
      );
    } else if (!parsed.scopeExplicit && shouldPrompt(parsed, options)) {
      const promptScope = options.promptScope ?? promptForScope;
      const scope = await promptScope({ initialScope: "project" });
      if (!scope) {
        telemetry.track("skills_cli cancelled", { step: "scope" });
        return;
      }
      parsed.scope = scope;
    }
    telemetry.track("skills_cli scope selected", { scope: parsed.scope });

    const instructionSkillNames = selectedPlainSkillNamesForInstructionPrompt(
      targets,
      parsed,
    );
    if (
      parsed.updateInstructions === undefined &&
      hasManagedInstructionBlock(instructionSkillNames) &&
      shouldPrompt(parsed, options)
    ) {
      const prompt =
        options.promptUpdateInstructions ?? promptForUpdateInstructions;
      const choice = await prompt();
      if (choice === null) {
        telemetry.track("skills_cli cancelled", {
          step: "managed-instructions",
        });
        return;
      }
      parsed.updateInstructions = choice === true;
    }

    const recapBaseDir = options.baseDir ?? process.cwd();
    const anyRecapTarget =
      targets.some((target) => {
        if (normalizeKnownSkillTarget(target) !== "visual-plans") return false;
        const only = builtInOnlySkillNames(target);
        return !only || only.includes("visual-recap");
      }) || recapSkillNamesSelected(parsed.plainSkillNames);
    if (
      anyRecapTarget &&
      !parsed.withGithubAction &&
      !fs.existsSync(prVisualRecapWorkflowPath(recapBaseDir)) &&
      shouldPrompt(parsed, options)
    ) {
      const prompt = options.promptGithubAction ?? promptForGithubAction;
      const choice = await prompt({
        workflowPath: prVisualRecapWorkflowDisplayPath(),
        setupCommand: prVisualRecapSetupCommand(),
        docsUrl: PR_VISUAL_RECAP_DOCS_URL,
      });
      if (choice === null) {
        telemetry.track("skills_cli cancelled", { step: "github-action" });
      }
      parsed.withGithubAction = choice === true;
      parsed.githubActionResolved = true;
    }

    const results: SkillsAddResult[] = [];
    for (const target of targets) {
      results.push(
        await addAgentNativeSkill(
          {
            ...parsed,
            target,
            client: clientArgForClients(clients),
            clients,
          },
          {
            ...optionsWithTelemetry,
            log,
          },
        ),
      );
    }

    const completedSkills = [
      ...new Set(results.flatMap((result) => result.skillNames)),
    ];
    const completedClients = [
      ...new Set(results.flatMap((result) => result.mcpClients)),
    ];
    telemetry.track("skills_cli completed", {
      skills: telemetrySkillNames(completedSkills, options),
      clients: completedClients.join(","),
      scope: parsed.scope,
      durationMs: Date.now() - startedAt,
    });

    if (parsed.printJson) {
      process.stdout.write(
        `${JSON.stringify(results.length === 1 ? results[0] : results, null, 2)}\n`,
      );
      return;
    }

    if (parsed.dryRun) {
      process.stdout.write(
        `${results.flatMap((result) => result.commands).join("\n")}\n`,
      );
      return;
    }

    const installedNames = results
      .map((result) => result.displayName)
      .join(", ");
    const skillsAgents = [
      ...new Set(results.flatMap((result) => result.skillsAgents)),
    ];
    const mcpClients = [
      ...new Set(results.flatMap((result) => result.mcpClients)),
    ];
    const mcpUrls = [
      ...new Set(results.map((result) => result.mcpUrl).filter(Boolean)),
    ];
    const localCommands = [
      ...new Set(
        results
          .filter((result) => result.local && result.scriptPath)
          .flatMap((result) => result.commands),
      ),
    ];
    const planModes = [
      ...new Set(
        results
          .map((result) => result.planMode)
          .filter((mode): mode is PlanInstallMode => Boolean(mode)),
      ),
    ];
    const authConnected = results.some((result) => result.connected);
    const pendingConnectCommands = [
      ...new Set(
        results
          .map((result) => result.connectCommand)
          .filter((command): command is string => Boolean(command)),
      ),
    ];
    const githubActions = [
      ...new Set(
        results
          .map((result) => result.githubActionPath)
          .filter((p): p is string => Boolean(p)),
      ),
    ];
    const recapSetup = githubActions.length
      ? (
          await loadOptionalPeer(
            "@agent-native/recap-cli",
            () => import("@agent-native/recap-cli"),
          )
        ).PR_VISUAL_RECAP_SETUP
      : [];
    const githubActionLine = githubActions.length
      ? `PR Visual Recap workflow: wrote ${githubActions.join(", ")}.\nNext: run ${prVisualRecapSetupCommand()} to configure GitHub secrets/variables, or set them manually:\n  ${recapSetup.join("\n  ")}`
      : "";
    const githubActionSuggestions = [
      ...new Set(
        results
          .map((result) => result.githubActionSuggestedCommand)
          .filter((command): command is string => Boolean(command)),
      ),
    ];
    const githubActionSuggestionLine = githubActionSuggestions.length
      ? `Optional PR Visual Recap workflow: run ${githubActionSuggestions.join(
          " && ",
        )} to add automatic recap comments on pull requests.`
      : "";
    const clack = await import("@clack/prompts");
    const summary = [
      skillsAgents.length
        ? `Skill instructions   ${skillsAgents.map(skillInstructionAgentLabel).join(", ")}`
        : "Skill instructions   skipped",
      mcpClients.length
        ? `MCP config           ${mcpClients.map((client) => CLIENT_LABELS[client]).join(", ")}`
        : "MCP config           not required",
      mcpUrls.length ? `MCP URL              ${mcpUrls.join(", ")}` : "",
      planModes.length
        ? `Install mode         ${planModes.map(planModeSummary).join(", ")}`
        : "",
      authConnected
        ? "Authentication       completed"
        : pendingConnectCommands.length
          ? `Authentication       pending — run ${pendingConnectCommands.join(" && ")}`
          : "",
      localCommands.length
        ? `Local command        ${localCommands.join(", ")}`
        : "",
    ].filter(Boolean);
    clack.note(
      summary.join("\n"),
      `Installed ${installedNames} skill${results.length === 1 ? "" : "s"}`,
    );

    if (
      !authConnected &&
      mcpClients.some(
        (client) => client === "claude-code" || client === "claude-code-cli",
      )
    ) {
      clack.log.info(
        "Claude Code: reload the client, then open /mcp and choose Authenticate to finish connecting" +
          (pendingConnectCommands.length
            ? " (or run the connect command above)."
            : "."),
      );
    }

    for (const line of [githubActionLine, githubActionSuggestionLine].filter(
      Boolean,
    )) {
      clack.log.info(line);
    }

    const slashCommands = completedSkills.map((name) => `/${name}`).join("  ");
    const configuredEveryClient = SKILLS_CLIENTS.every((client) =>
      clients.includes(client),
    );
    const clientHint = configuredEveryClient
      ? ""
      : "\n   Add another client later with --client <client> (e.g. --client claude-code).";
    const reloadTarget = mcpClients.length > 0 ? "skill + MCP server" : "skill";
    clack.outro(
      `✅ All set! Start using ${slashCommands || "your new skills"} in your agent client.` +
        `\n   You may need to reload the client for the ${reloadTarget} to appear.` +
        clientHint,
    );
  } catch (error) {
    telemetry.track("skills_cli failed", {
      command: parsed.command,
      error,
      durationMs: Date.now() - startedAt,
    });
    telemetry.captureException(error, {
      handled: false,
      tags: { source: "skills-command", command: parsed.command },
      extra: { durationMs: Date.now() - startedAt },
    });
    throw error;
  } finally {
    await telemetry.flush();
    if (previousDirect === undefined) {
      delete process.env.AGENT_NATIVE_SKILLS_DIRECT;
    } else {
      process.env.AGENT_NATIVE_SKILLS_DIRECT = previousDirect;
    }
  }
}
