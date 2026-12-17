import { buildSkill, withMcpSkillsPointer } from "@agent-native/core/mcp";
import { agentNativeMcpInstructions } from "@agent-native/core/shared";
import { describe, expect, it } from "vitest";

import {
  DESIGN_MCP_INSTRUCTIONS,
  DESIGN_MCP_KEY_TOOLS,
  DESIGN_STEERING_SKILL,
  DESIGN_STEERING_SKILL_NAME,
} from "./mcp-steering.js";

describe("design MCP steering", () => {
  it("serves the rules within Claude Code's 4,096 char instruction limit", () => {
    const built = buildSkill(
      DESIGN_STEERING_SKILL.name,
      DESIGN_STEERING_SKILL.skillMd,
      {
        references: DESIGN_STEERING_SKILL.references,
        requireExportedVisibility: true,
      },
    );
    const served = withMcpSkillsPointer(
      agentNativeMcpInstructions(
        DESIGN_MCP_INSTRUCTIONS,
        DESIGN_MCP_KEY_TOOLS,
        true,
      ),
      [built],
    ) as string;
    expect(served.length).toBeLessThanOrEqual(4_096);
    for (const rule of [
      "start-design-task",
      "untested",
      "8px",
      "screenshot",
      "override",
      "send-builder-message",
      `skill://${DESIGN_STEERING_SKILL_NAME}/SKILL.md`,
    ]) {
      expect(served).toContain(rule);
    }
  });

  it("serves the steering skill with its references", () => {
    const built = buildSkill(
      DESIGN_STEERING_SKILL.name,
      DESIGN_STEERING_SKILL.skillMd,
      {
        references: DESIGN_STEERING_SKILL.references,
        requireExportedVisibility: true,
      },
    );
    expect(built.entry.uri).toBe(
      `skill://${DESIGN_STEERING_SKILL_NAME}/SKILL.md`,
    );
    expect(built.files.map((file) => file.uri).sort()).toEqual([
      `skill://${DESIGN_STEERING_SKILL_NAME}/SKILL.md`,
      `skill://${DESIGN_STEERING_SKILL_NAME}/references/diverge.md`,
      `skill://${DESIGN_STEERING_SKILL_NAME}/references/quality.md`,
    ]);
  });
});
