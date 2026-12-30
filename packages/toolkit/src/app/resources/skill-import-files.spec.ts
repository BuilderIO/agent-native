// @vitest-environment happy-dom

import { describe, expect, it } from "vitest";

import {
  bytesToBase64,
  classifySkillText,
  keptSkillPick,
  pastedSkillName,
  pickedFromInput,
  SKILL_IMPORT_MAX_BYTES,
  SkillFilesError,
  skillImportSourceForFiles,
  startingSkillPick,
  storedSkillFlags,
} from "./skill-import-files.js";

function fileAt(path: string, text: string, size?: number) {
  const file = new File([text], path.split("/").pop() ?? path);
  Object.defineProperty(file, "webkitRelativePath", { value: path });
  if (size !== undefined) Object.defineProperty(file, "size", { value: size });
  return file;
}

describe("classifySkillText", () => {
  it("tells a link, a skill and a description apart", () => {
    expect(classifySkillText("   ")).toBe("empty");
    expect(classifySkillText("https://github.com/acme/skills")).toBe("github");
    expect(classifySkillText("github.com/acme/skills/tree/main/pdf")).toBe(
      "github",
    );
    expect(classifySkillText("---\nname: pdf\n---\nUse it.")).toBe("skill");
    expect(classifySkillText("# Release notes\n\nStep one\nStep two")).toBe(
      "skill",
    );
    expect(classifySkillText("Review a pull request for risky changes")).toBe(
      "description",
    );
    expect(classifySkillText("https://example.com/skills")).toBe("description");
  });

  it("counts text as a skill only when it starts with a heading", () => {
    expect(classifySkillText("# Standup\nAsk each person for blockers.")).toBe(
      "skill",
    );
    expect(classifySkillText("# Standup")).toBe("description");
    expect(
      classifySkillText(
        "Make me a skill that\n# lists the blockers\nfor standup",
      ),
    ).toBe("description");
  });

  it("names pasted text from its first heading", () => {
    expect(pastedSkillName("# Release notes\n\nSteps")).toBe("Release notes");
    expect(pastedSkillName("No heading")).toBeUndefined();
  });
});

describe("pickedFromInput", () => {
  it("keeps folder paths and leaves out system leftovers", () => {
    const picked = pickedFromInput([
      fileAt("pdf/SKILL.md", "a"),
      fileAt("pdf/.DS_Store", "x"),
      fileAt("pdf/node_modules/x/index.js", "x"),
      fileAt("pdf/._SKILL.md", "x"),
    ]);
    expect(picked.map((file) => file.path)).toEqual(["pdf/SKILL.md"]);
  });
});

describe("skillImportSourceForFiles", () => {
  it("sends files with their paths and contents", async () => {
    const source = await skillImportSourceForFiles(
      pickedFromInput([fileAt("pdf/SKILL.md", "hello")]),
    );
    expect(source).toEqual({
      kind: "files",
      files: [
        {
          path: "pdf/SKILL.md",
          data: bytesToBase64(new TextEncoder().encode("hello")),
        },
      ],
    });
  });

  it("sends a ZIP or .skill file on its own", async () => {
    const source = await skillImportSourceForFiles(
      pickedFromInput([new File(["zip"], "greeter.skill")]),
    );
    expect(source).toMatchObject({ kind: "zip", name: "greeter.skill" });
    await expect(
      skillImportSourceForFiles(
        pickedFromInput([
          new File(["zip"], "a.zip"),
          new File(["md"], "SKILL.md"),
        ]),
      ),
    ).rejects.toMatchObject({ problem: { kind: "oneZip" } });
  });

  it("sends a ZIP inside a picked folder as one of its files", async () => {
    const source = await skillImportSourceForFiles(
      pickedFromInput([
        fileAt("pdf/SKILL.md", "a"),
        fileAt("pdf/assets/sample.zip", "zip"),
      ]),
    );
    expect(source).toMatchObject({ kind: "files" });
    expect(
      source.kind === "files" ? source.files.map((file) => file.path) : [],
    ).toEqual(["pdf/SKILL.md", "pdf/assets/sample.zip"]);
  });

  it("stops before sending files over the size limit", async () => {
    const error = await skillImportSourceForFiles(
      pickedFromInput([
        fileAt("big/SKILL.md", "x", SKILL_IMPORT_MAX_BYTES + 1),
      ]),
    ).catch((failure: unknown) => failure);
    expect(error).toBeInstanceOf(SkillFilesError);
    expect((error as SkillFilesError).problem).toEqual({
      kind: "tooLarge",
      bytes: SKILL_IMPORT_MAX_BYTES + 1,
    });
  });

  it("says when nothing was picked", async () => {
    await expect(skillImportSourceForFiles([])).rejects.toMatchObject({
      problem: { kind: "empty" },
    });
  });
});

describe("startingSkillPick", () => {
  const skill = (slug: string, files: number) => ({
    slug,
    files: Array.from({ length: files }, () => ({ size: 10 })),
  });

  it("ticks every skill when they fit in one add", () => {
    expect([...startingSkillPick([skill("a", 2), skill("b", 3)])]).toEqual([
      "a",
      "b",
    ]);
  });

  it("ticks none when a repository is bigger than one add", () => {
    expect(startingSkillPick([skill("a", 200), skill("b", 200)]).size).toBe(0);
  });

  it("always ticks a skill that's the only one found", () => {
    expect([...startingSkillPick([skill("a", 400)])]).toEqual(["a"]);
  });
});

describe("keptSkillPick", () => {
  it("keeps the ticked folders after a refresh and leaves new skills unticked", () => {
    const before = [
      { slug: "alpha", folder: "skills/a" },
      { slug: "beta", folder: "skills/b" },
    ];
    const after = [
      { slug: "alpha", folder: "skills/a" },
      { slug: "beta-renamed", folder: "skills/b" },
      { slug: "gamma", folder: "skills/c" },
    ];
    expect([...keptSkillPick(before, new Set(["beta"]), after)]).toEqual([
      "beta-renamed",
    ]);
  });
});

describe("storedSkillFlags", () => {
  it("reads the flags kept on a skill and ignores anything else", () => {
    const flag = { kind: "hidden-characters", path: "SKILL.md", line: 2 };
    expect(
      storedSkillFlags(
        JSON.stringify({ importFlags: [flag, { kind: "other" }] }),
      ),
    ).toEqual([flag]);
    expect(storedSkillFlags(null)).toEqual([]);
    expect(storedSkillFlags("not json")).toEqual([]);
    expect(storedSkillFlags(JSON.stringify({ source: "x" }))).toEqual([]);
  });
});
