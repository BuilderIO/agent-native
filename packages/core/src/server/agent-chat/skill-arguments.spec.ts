import { describe, expect, it } from "vitest";

import {
  applySkillArguments,
  skillInvocationArguments,
  splitSkillArguments,
} from "./skill-arguments.js";

const frontmatter = "---\nname: fix\nargument-hint: [$0]\n---\n";

describe("splitSkillArguments", () => {
  it("splits on whitespace and groups quoted words", () => {
    expect(splitSkillArguments(`"hello world" second 'third one'`)).toEqual([
      "hello world",
      "second",
      "third one",
    ]);
    expect(splitSkillArguments(`say "a \\"quoted\\" word"`)).toEqual([
      "say",
      'a "quoted" word',
    ]);
    expect(splitSkillArguments('empty "" kept')).toEqual(["empty", "", "kept"]);
    expect(splitSkillArguments("   ")).toEqual([]);
  });
});

describe("applySkillArguments", () => {
  it("fills $ARGUMENTS, indexed and named placeholders in the body only", () => {
    expect(
      applySkillArguments(
        `${frontmatter}All: $ARGUMENTS. First: $0. Second: $ARGUMENTS[1]. Issue: $issue, branch: $branch.`,
        ` 123 "main branch" `,
        ["issue", "branch"],
      ),
    ).toBe(
      `${frontmatter}All: 123 "main branch". First: 123. Second: main branch. Issue: 123, branch: main branch.`,
    );
  });

  it("keeps a missing indexed argument as written and empties a missing named one", () => {
    expect(
      applySkillArguments("Third: $2 $ARGUMENTS[2]. Branch: [$branch]", "one", [
        "issue",
        "branch",
      ]),
    ).toBe("Third: $2 $ARGUMENTS[2]. Branch: []");
  });

  it("leaves undeclared names, like shell variables, alone", () => {
    expect(applySkillArguments("cd $HOME && echo $issue", "x")).toBe(
      "cd $HOME && echo $issue",
    );
  });

  it("treats one backslash as an escape and two as literal backslashes", () => {
    expect(applySkillArguments("Costs \\$1.00, path \\\\$0", "a b")).toBe(
      "Costs $1.00, path \\\\a",
    );
  });

  it("inserts values literally without expanding placeholders inside them", () => {
    expect(applySkillArguments("Got $0 and $1", "$1 two")).toBe(
      "Got $1 and two",
    );
  });

  it("fills $ARGUMENTS with an empty string when nothing was typed", () => {
    expect(applySkillArguments("Input: [$ARGUMENTS]", "")).toBe("Input: []");
  });
});

describe("skillInvocationArguments", () => {
  it("takes what was typed after /name", () => {
    expect(
      skillInvocationArguments(
        `/release-notes 1.2 "beta testers"`,
        "release-notes",
      ),
    ).toBe(`1.2 "beta testers"`);
  });

  it("finds /name after other words", () => {
    expect(skillInvocationArguments("please /fix 42", "fix")).toBe("42");
  });

  it("is empty when nothing follows /name", () => {
    expect(skillInvocationArguments("/fix", "fix")).toBe("");
  });

  it("does not match a longer name that starts with the skill's name", () => {
    expect(skillInvocationArguments("/fixer 42", "fix")).toBe("/fixer 42");
  });

  it("uses the whole message when /name is not in it", () => {
    expect(skillInvocationArguments(" summarize this ", "fix")).toBe(
      "summarize this",
    );
  });

  it("leaves out chat context added after the message", () => {
    expect(
      skillInvocationArguments(
        "/fix 42\n\n<context>selected rows</context>",
        "fix",
      ),
    ).toBe("42");
  });
});
