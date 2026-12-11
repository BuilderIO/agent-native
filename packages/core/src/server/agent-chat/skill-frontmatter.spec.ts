import { describe, expect, it } from "vitest";

import {
  isModelInvocableSkill,
  parseSkillBoolean,
  parseSkillFrontmatter,
  skillListingDescription,
  splitSkillList,
} from "./skill-frontmatter.js";

function skill(frontmatter: string): string {
  return `---\nname: fix-issue\ndescription: Fix an issue.\n${frontmatter}\n---\nBody`;
}

describe("parseSkillFrontmatter", () => {
  it("reads Claude Code's settings", () => {
    expect(
      parseSkillFrontmatter(
        skill(
          [
            "when_to_use: When someone pastes an issue link.",
            "disable-model-invocation: true",
            "argument-hint: [issue-number]",
            "arguments: issue branch",
            "model: opus",
            "effort: High",
            "allowed-tools: Bash(git add *) Bash(git status *)",
            "disallowed-tools: send-email, delete-*",
          ].join("\n"),
        ),
      ),
    ).toMatchObject({
      name: "fix-issue",
      description: "Fix an issue.",
      whenToUse: "When someone pastes an issue link.",
      disableModelInvocation: true,
      argumentHint: "[issue-number]",
      arguments: ["issue", "branch"],
      model: "opus",
      effort: "high",
      allowedTools: ["Bash(git add *)", "Bash(git status *)"],
      disallowedTools: ["send-email", "delete-*"],
    });
  });

  it("reads lists written as YAML lists, block or inline", () => {
    const meta = parseSkillFrontmatter(
      skill(
        [
          "description: Use when: the colon would break a YAML parser",
          "arguments: [issue, branch]",
          "allowed-tools:",
          "  - Read",
          "  - Bash(npm test *)",
          "disallowed-tools:",
          "- web-request",
          "effort: max",
        ].join("\n"),
      ),
    );
    expect(meta.arguments).toEqual(["issue", "branch"]);
    expect(meta.allowedTools).toEqual(["Read", "Bash(npm test *)"]);
    expect(meta.disallowedTools).toEqual(["web-request"]);
    expect(meta.effort).toBe("max");
  });

  it("leaves unset or unknown values out", () => {
    const meta = parseSkillFrontmatter(
      skill("model: inherit\neffort: extreme\nuser-invocable: maybe"),
    );
    expect(meta.model).toBeUndefined();
    expect(meta.effort).toBeUndefined();
    expect(meta.userInvocable).toBeUndefined();
    expect(meta.disableModelInvocation).toBeUndefined();
    expect(meta.arguments).toBeUndefined();
    expect(meta.allowedTools).toBeUndefined();
  });

  it("reads user-invocable the way Claude Code does", () => {
    expect(
      parseSkillFrontmatter(skill("user-invocable: no")).userInvocable,
    ).toBe(false);
    expect(
      parseSkillFrontmatter(skill("user-invocable: TRUE")).userInvocable,
    ).toBe(true);
  });
});

describe("parseSkillBoolean", () => {
  it.each([
    ["true", true],
    ["Yes", true],
    ["on", true],
    ["1", true],
    ["false", false],
    ["NO", false],
    ["off", false],
    ["0", false],
    ["", undefined],
    ["sometimes", undefined],
  ])("reads %j as %j", (value, expected) => {
    expect(parseSkillBoolean(value)).toBe(expected);
  });
});

describe("splitSkillList", () => {
  it("splits on spaces and commas outside parentheses and quotes", () => {
    expect(
      splitSkillList(
        'Read, Grep Bash(git add *) Bash("${CLAUDE_SKILL_DIR}/run.sh" *)',
      ),
    ).toEqual([
      "Read",
      "Grep",
      "Bash(git add *)",
      'Bash("${CLAUDE_SKILL_DIR}/run.sh" *)',
    ]);
  });
});

describe("skill listing helpers", () => {
  it("lists a skill unless disable-model-invocation is true", () => {
    expect(isModelInvocableSkill({})).toBe(true);
    expect(isModelInvocableSkill({ disableModelInvocation: false })).toBe(true);
    expect(isModelInvocableSkill({ disableModelInvocation: true })).toBe(false);
  });

  it("appends when_to_use to the description", () => {
    expect(
      skillListingDescription({
        description: "Fix an issue.",
        whenToUse: "When someone pastes a link.",
      }),
    ).toBe("Fix an issue. When someone pastes a link.");
    expect(skillListingDescription({ whenToUse: "Only this." })).toBe(
      "Only this.",
    );
  });
});
