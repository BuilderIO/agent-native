import { buildSkill } from "@agent-native/core/mcp";
import { describe, expect, it } from "vitest";

import {
  DESIGN_MCP_INSTRUCTIONS,
  DESIGN_STEERING_SKILL,
  DESIGN_STEERING_SKILL_NAME,
} from "./mcp-steering.js";

describe("design MCP steering", () => {
  it("fits Claude Code's 4,096 char instruction limit and leads with the rules", () => {
    expect(DESIGN_MCP_INSTRUCTIONS.length).toBeLessThanOrEqual(4_000);
    const head = DESIGN_MCP_INSTRUCTIONS.slice(0, 512);
    for (const rule of [
      "start-design-task",
      "untested",
      "8px",
      "screenshot",
      "override",
      `skill://${DESIGN_STEERING_SKILL_NAME}/SKILL.md`,
    ]) {
      expect(head).toContain(rule);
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
