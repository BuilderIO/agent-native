import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import getVisualEditPending from "../../actions/get-visual-edit-pending.js";
import { DESIGN_MCP_KEY_TOOLS } from "../mcp-steering.js";

const agentChatSource = readFileSync(
  new URL("./agent-chat.ts", import.meta.url),
  "utf8",
);
const reviewFeedbackSkill = readFileSync(
  new URL(
    "../../.agents/skills/design-review-feedback/SKILL.md",
    import.meta.url,
  ),
  "utf8",
);
const designTemplateSkill = readFileSync(
  new URL("../../.agents/skills/design-templates/SKILL.md", import.meta.url),
  "utf8",
);
const designAgentGuide = readFileSync(
  new URL("../../AGENTS.md", import.meta.url),
  "utf8",
);
const designGenerationSkill = readFileSync(
  new URL("../../.agents/skills/design-generation/SKILL.md", import.meta.url),
  "utf8",
);
const designAuthoringReference = readFileSync(
  new URL(
    "../../.agents/skills/design-generation/references/authoring.md",
    import.meta.url,
  ),
  "utf8",
);

describe("design review agent instructions", () => {
  it.each([
    ["agent chat system prompt", agentChatSource],
    ["design-review-feedback skill", reviewFeedbackSkill],
  ])("requires resolution notes in the %s", (_surface, instructions) => {
    expect(instructions).toContain("resolutionNote");
    expect(instructions).toContain("one-line description");
    expect(instructions).toContain("persisted change");
  });
});

describe("external design authoring catalog", () => {
  it("keeps context reads and writes on the compact connector surface", () => {
    for (const name of [
      "open-visual-edit",
      "get-visual-edit-pending",
      "connect-localhost",
      "add-localhost-screens",
      "list-localhost-connections",
      "update-screen-source",
      "list-designs",
      "get-design-snapshot",
      "create-design",
      "create-design-from-template",
      "edit-design",
      "generate-design",
      "delete-file",
    ]) {
      expect(agentChatSource).toContain(`\"${name}\"`);
    }
    expect(agentChatSource).toContain(
      "connectorCatalog: EXTERNAL_CONNECTOR_TOOL_NAMES",
    );
    // oracle-change: planning joins the advertised MCP tools alongside the visual handoff.
    expect(DESIGN_MCP_KEY_TOOLS).toEqual([
      "start-design-task",
      "get-visual-edit-pending",
      "clear-edits",
    ]);
    expect(agentChatSource).toContain("keyToolNames: DESIGN_MCP_KEY_TOOLS");
    const connectorCatalog = agentChatSource.slice(
      agentChatSource.indexOf("const EXTERNAL_CONNECTOR_TOOL_NAMES = ["),
      agentChatSource.indexOf("const INITIAL_TOOL_NAMES = ["),
    );
    expect(connectorCatalog).toContain('"get-visual-edit-pending"');
    expect(connectorCatalog).toContain('"clear-edits"');
    const initialTools = agentChatSource.slice(
      agentChatSource.indexOf("const INITIAL_TOOL_NAMES = ["),
      agentChatSource.indexOf("const DESIGN_EDIT_TOOLS = new Set(["),
    );
    expect(initialTools).not.toContain('"clear-edits"');
    expect(connectorCatalog).toContain('"delete-file"');
    // oracle-change: Design Systems removed from Design; its assertions no longer apply
    expect(agentChatSource).toContain(
      'externalAgents: { writes: "allowlisted" }',
    );
    expect(getVisualEditPending.tool.description).toContain(
      "tweakSelectionsRevision",
    );
  });

  it("keeps explicit multi-page and prototype behavior in the acceptance contract", () => {
    expect(agentChatSource).toContain(
      "requested content, named pages, and page counts as acceptance criteria",
    );
    expect(agentChatSource).toContain(
      "call generate-screens with every requested page",
    );
    expect(agentChatSource).toContain(
      "Generated controls that look interactive must work in the prototype",
    );
    expect(agentChatSource).toContain(
      "Exercise the primary links and buttons before reporting completion",
    );
  });
});

describe("design autosave tool coverage", () => {
  it("treats clear-edits as a persisted design edit", () => {
    const editToolsStart = agentChatSource.indexOf("const DESIGN_EDIT_TOOLS");
    const fileTargetStart = agentChatSource.indexOf(
      "const DESIGN_FILE_TARGET_TOOLS",
    );

    expect(agentChatSource.slice(editToolsStart, fileTargetStart)).toContain(
      '"clear-edits"',
    );
  });

  it("treats screen renames as persisted design edits", () => {
    const editToolsStart = agentChatSource.indexOf("const DESIGN_EDIT_TOOLS");
    const fileTargetStart = agentChatSource.indexOf(
      "const DESIGN_FILE_TARGET_TOOLS",
    );
    const helperStart = agentChatSource.indexOf("function eventRecord");

    expect(agentChatSource.slice(editToolsStart, fileTargetStart)).toContain(
      '"rename-screen"',
    );
    expect(agentChatSource.slice(fileTargetStart, helperStart)).toContain(
      '"rename-screen"',
    );
    expect(agentChatSource).toContain(
      'tool === "delete-file" || tool === "rename-screen" || tool === "update-file"',
    );
  });
});

describe("select and reprompt agent contract", () => {
  it("keeps the preview-only rule in every always-visible instruction surface", () => {
    expect(agentChatSource).toContain(
      "the design must remain unchanged until the user accepts a preview",
    );
    expect(agentChatSource).toContain('"propose-node-rewrite"');
    expect(agentChatSource).toContain("frontend-only resolve-node-rewrite");
    expect(designAgentGuide.slice(0, 6_000)).toContain("[Reprompt selection]");
    expect(designAgentGuide.slice(0, 6_000)).toContain("propose-node-rewrite");
    expect(agentChatSource).toContain("[Selection question]");
    expect(designAgentGuide.slice(0, 6_000)).toContain("[Selection question]");
  });
});

describe("design template agent instructions", () => {
  it.each([
    ["agent chat system prompt", agentChatSource],
    ["design-templates skill", designTemplateSkill],
  ])(
    "allows rereading after a template edit conflict in the %s",
    (_surface, instructions) => {
      expect(instructions).toContain(
        "conflicts, reread the current file before retrying",
      );
    },
  );

  it.each([
    ["agent chat system prompt", agentChatSource],
    ["design-templates skill", designTemplateSkill],
    ["Design AGENTS guide", designAgentGuide],
  ])(
    "uses the main action surface and resolves templates or prior designs in the %s",
    (_surface, instructions) => {
      expect(instructions).toContain("list-design-templates");
      expect(instructions).toContain("list-designs");
      expect(instructions).toContain("create-design-from-template");
      expect(instructions).toContain("get-design-snapshot");
      expect(instructions).toContain("edit-design");
      expect(instructions).not.toMatch(/`list-templates`/);
      expect(instructions).not.toMatch(/`save-as-template`/);
    },
  );
});

describe("design image generation instructions", () => {
  it.each([
    ["agent chat system prompt", agentChatSource],
    ["design-generation skill", designGenerationSkill],
  ])(
    "uses the Assets MCP tools instead of other apps in the %s",
    (_surface, instructions) => {
      expect(instructions).toContain("generate-asset");
      expect(instructions).toContain("insert-asset");
      expect(instructions).toContain("connect-assets-mcp");
      expect(instructions).not.toContain("call-agent");
      expect(instructions).not.toContain("describe-workspace-apps");
    },
  );

  it("names generate-image and the raster-vs-vector rule in the system prompt", () => {
    expect(agentChatSource).toContain("generate-image");
    expect(agentChatSource).toContain("tool-search");
    expect(agentChatSource).toContain("SVG/CSS");
    expect(agentChatSource).toMatch(/photograph/i);
    expect(agentChatSource).toMatch(/do not force imagery/i);
    expect(agentChatSource).toMatch(
      /For raster imagery, select a Nano Banana or OpenAI Image raster model in Design's generate-image action\. Arrow models return editable SVG and are for requests that explicitly call for editable vector art, not raster imagery\./,
    );
  });

  it("falls back to generate-image when Assets is absent and only reports unavailable if neither is discoverable", () => {
    expect(agentChatSource).toMatch(
      /If no Assets MCP tool is available[^.]*generate-image[^.]*discoverable[^.]*only say image generation is unavailable if neither/,
    );
    expect(agentChatSource).not.toMatch(
      /Assets is not connected for this organization: say so/,
    );
  });

  it("signals imagery-vs-vector decisions in the design-generation skill description", () => {
    const frontmatter = designGenerationSkill.split("---")[1] ?? "";
    expect(frontmatter).toMatch(/generated imagery/i);
    expect(frontmatter).toMatch(/vector/i);
  });
});

describe("design image generation discovery and placement", () => {
  const skillImagery = designAuthoringReference.slice(
    designAuthoringReference.indexOf("## Imagery"),
  );
  const promptText = agentChatSource.replace(/\s+/g, " ");
  const skillText = skillImagery.replace(/\s+/g, " ");

  it.each([
    [
      "agent chat system prompt",
      promptText,
      /If neither[^.]*is directly callable, discover one with tool-search, then place successful image results with insert-asset\./,
      /If no Assets MCP tool is available, use Design's generate-image if it is discoverable; only say image generation is unavailable if neither can be discovered/,
    ],
    [
      "design-generation skill imagery section",
      skillText,
      /If neither tool is directly callable, discover one with `tool-search`; only report image generation unavailable if neither can be discovered\./,
      /When Assets itself is absent[^.]*still try Design `generate-image` if directly callable; otherwise discover it with `tool-search`, and report image generation unavailable only if neither generator can be discovered/,
    ],
  ])(
    "keeps discovery and Assets-absent fallback rules in the %s",
    (_s, text, discoveryRule, assetsAbsentRule) => {
      expect(text).toMatch(discoveryRule);
      expect(text).toMatch(assetsAbsentRule);
      expect(text).toContain("generate-image");
      expect(text).toContain("generate-asset");
    },
  );

  it("places successful generated image results via insert-asset in the system prompt", () => {
    expect(promptText).toMatch(
      /place successful image results with insert-asset\./,
    );
  });

  it("directs both generation paths and picker results to insert-asset in the skill", () => {
    const placement = skillImagery
      .slice(
        skillImagery.indexOf("**Placement is a two-step pass**"),
        skillImagery.indexOf("**Vector illustrations stay inline"),
      )
      .replace(/\s+/g, " ");
    expect(placement).toMatch(
      /`generate-image`[^.]*`generate-asset`[^.]*returns a successful URL, call `insert-asset` with that URL/,
    );
    expect(placement).toMatch(
      /Assets picker returns[^]*preserve its `assetId`, `runId`, and URLs verbatim/,
    );
  });

  it("separates photographic imagery from utility UI and vector art", () => {
    expect(agentChatSource).toContain("commission as raster art");
    expect(agentChatSource).toContain("simple vector illustrations as SVG/CSS");
    expect(agentChatSource).toMatch(/do not force imagery onto every screen/i);
    expect(skillImagery).toContain("commission as art");
    expect(skillImagery).toContain("simple vector illustrations");
    expect(skillImagery).toMatch(/do not force imagery onto every screen/i);
    expect(skillText).toMatch(
      /When using Design `generate-image` for raster imagery, choose a Nano Banana or OpenAI Image raster model\. Arrow models return editable SVG and are for requests that explicitly call for editable vector art, not raster imagery\./,
    );
    expect(skillImagery).toContain('callerAppId: "design"');
    expect(skillImagery).not.toContain("do not try to reach");
  });
});
