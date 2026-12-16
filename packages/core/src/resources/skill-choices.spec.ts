import { beforeEach, describe, expect, it, vi } from "vitest";

import type { ReferencedSkill } from "./skill-choices.js";

const userSettings = new Map<string, Record<string, unknown>>();
const orgSettings = new Map<string, Record<string, unknown>>();
const mockResourceListOrganization = vi.fn();
const mockResourceList = vi.fn();
const mockResourceOwnersAtPaths = vi.fn();
const mockExecute = vi.fn();
let workspaceAppId: string | null = "mail";

vi.mock("../settings/user-settings.js", () => ({
  getUserSetting: async (email: string, key: string) =>
    userSettings.get(`${email}:${key}`) ?? null,
  getUserSettings: async (emails: string[], key: string) =>
    new Map(
      emails.map((email) => [
        email,
        userSettings.get(`${email}:${key}`) ?? null,
      ]),
    ),
  mutateUserSetting: async (
    email: string,
    key: string,
    update: (
      current: Record<string, unknown> | null,
    ) => Record<string, unknown>,
  ) => {
    userSettings.set(
      `${email}:${key}`,
      update(userSettings.get(`${email}:${key}`) ?? null),
    );
  },
}));

vi.mock("../settings/org-settings.js", () => ({
  getOrgSetting: async (orgId: string, key: string) =>
    orgSettings.get(`${orgId}:${key}`) ?? null,
  mutateOrgSetting: async (
    orgId: string,
    key: string,
    update: (
      current: Record<string, unknown> | null,
    ) => Record<string, unknown>,
  ) => {
    orgSettings.set(
      `${orgId}:${key}`,
      update(orgSettings.get(`${orgId}:${key}`) ?? null),
    );
  },
}));

vi.mock("./store.js", () => ({
  WORKSPACE_OWNER: "__workspace__",
  resourceList: (...args: unknown[]) => mockResourceList(...args),
  resourceListOrganization: (...args: unknown[]) =>
    mockResourceListOrganization(...args),
  resourceOwnersAtPaths: (...args: unknown[]) =>
    mockResourceOwnersAtPaths(...args),
  resourceWorkspaceAppId: () => workspaceAppId,
}));

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({ execute: (...args: unknown[]) => mockExecute(...args) }),
}));

const {
  NO_SKILL_CHOICES,
  SKILL_MARKS_SETTING_KEY,
  SKILL_SWITCHES_SETTING_KEY,
  applySkillChoices,
  isSkillOn,
  readSkillChoiceCounts,
  readPersonalSkillUses,
  skillUsageRecorder,
  readSkillChoices,
  readSkillReference,
  requiredSkillPaths,
  requiredSkillResource,
  setSkillMark,
  setSkillSwitch,
  skillMarkFor,
  skillReferenceResource,
} = await import("./skill-choices.js");

type Skill = { path: string; from: string };
const skill = (from: string, path: string): Skill => ({ from, path });
const names = (skills: Skill[]) =>
  skills.map((entry) => `${entry.from}:${entry.path}`);

beforeEach(() => {
  userSettings.clear();
  orgSettings.clear();
  mockResourceListOrganization.mockReset();
  mockResourceList.mockReset();
  mockResourceList.mockResolvedValue([]);
  mockResourceOwnersAtPaths.mockReset();
  mockExecute.mockReset();
  workspaceAppId = "mail";
});

describe("isSkillOn", () => {
  const at = 1;

  it("keeps a Recommended skill on until the person switches it off", () => {
    const choices = { switches: {}, marks: {} };
    expect(isSkillOn(choices, "organization", "skills/a/SKILL.md")).toBe(true);
    expect(
      isSkillOn(
        {
          ...choices,
          switches: { "organization:skills/a/SKILL.md": { on: false, at } },
        },
        "organization",
        "skills/a/SKILL.md",
      ),
    ).toBe(false);
  });

  it("keeps an Optional skill off until the person switches it on", () => {
    const marks = { "workspace:skills/a/SKILL.md": "optional" as const };
    expect(
      isSkillOn({ switches: {}, marks }, "workspace", "skills/a/SKILL.md"),
    ).toBe(false);
    expect(
      isSkillOn(
        {
          switches: { "workspace:skills/a/SKILL.md": { on: true, at } },
          marks,
        },
        "workspace",
        "skills/a/SKILL.md",
      ),
    ).toBe(true);
  });

  it("keeps a Required skill on whatever the person switched", () => {
    const choices = {
      switches: { "organization:skills/a/SKILL.md": { on: false, at } },
      marks: { "organization:skills/a/SKILL.md": "required" as const },
    };
    expect(isSkillOn(choices, "organization", "skills/a/SKILL.md")).toBe(true);
  });

  it("never marks a personal skill", () => {
    const choices = {
      switches: {},
      marks: { "personal:skills/a/SKILL.md": "required" as const },
    };
    expect(skillMarkFor(choices, "personal", "skills/a/SKILL.md")).toBe(
      "recommended",
    );
  });
});

describe("applySkillChoices", () => {
  const layers = {
    personal: [
      skill("me", "skills/a/SKILL.md"),
      skill("me", "skills/b/SKILL.md"),
    ],
    organization: [
      skill("org", "skills/a/SKILL.md"),
      skill("org", "skills/c/SKILL.md"),
    ],
    workspace: [
      skill("dispatch", "skills/c/SKILL.md"),
      skill("dispatch", "skills/d/SKILL.md"),
    ],
  };

  it("changes nothing until someone acts", () => {
    const { required, rest } = applySkillChoices(layers, NO_SKILL_CHOICES);
    expect(required).toEqual([]);
    expect(names(rest)).toEqual([
      "me:skills/a/SKILL.md",
      "me:skills/b/SKILL.md",
      "org:skills/c/SKILL.md",
      "dispatch:skills/d/SKILL.md",
    ]);
  });

  it("brings the shared copy back when the person switches off their own", () => {
    const { rest } = applySkillChoices(layers, {
      switches: { "personal:skills/a/SKILL.md": { on: false, at: 1 } },
      marks: {},
    });
    expect(names(rest)).toContain("org:skills/a/SKILL.md");
    expect(names(rest)).not.toContain("me:skills/a/SKILL.md");
  });

  it("drops switched-off and unswitched Optional skills", () => {
    const { rest } = applySkillChoices(layers, {
      switches: { "organization:skills/c/SKILL.md": { on: false, at: 1 } },
      marks: { "workspace:skills/d/SKILL.md": "optional" },
    });
    // With the organization's off, Dispatch's copy at the same path shows.
    expect(names(rest)).toEqual([
      "me:skills/a/SKILL.md",
      "me:skills/b/SKILL.md",
      "dispatch:skills/c/SKILL.md",
    ]);
  });

  it("puts a Required skill first, over the person's own at the same path", () => {
    const { required, rest } = applySkillChoices(layers, {
      switches: { "organization:skills/a/SKILL.md": { on: false, at: 1 } },
      marks: { "organization:skills/a/SKILL.md": "required" },
    });
    expect(names(required)).toEqual(["org:skills/a/SKILL.md"]);
    expect(names(rest)).not.toContain("me:skills/a/SKILL.md");
  });

  it("lets a Required Dispatch skill beat the organization's at the same path", () => {
    const { required, rest } = applySkillChoices(layers, {
      switches: {},
      marks: { "workspace:skills/c/SKILL.md": "required" },
    });
    expect(names(required)).toEqual(["dispatch:skills/c/SKILL.md"]);
    expect(names(rest)).not.toContain("org:skills/c/SKILL.md");
  });
});

describe("stored choices", () => {
  it("reads only this organization's and app's choices and drops malformed ones", async () => {
    userSettings.set(`ana@x.com:${SKILL_SWITCHES_SETTING_KEY}`, {
      "personal:skills/a/SKILL.md": { on: false, at: 5 },
      "org-1/organization:skills/b/SKILL.md": { on: true, at: 6 },
      "org-1/workspace@mail:skills/c/SKILL.md": { on: false, at: 7 },
      "org-1/workspace@calendar:skills/c/SKILL.md": { on: true, at: 8 },
      "org-1/organization:skills/d/SKILL.md": { on: "no", at: 9 },
      "org-1/elsewhere:skills/e/SKILL.md": { on: false, at: 10 },
      "org-2/organization:skills/g/SKILL.md": { on: false, at: 11 },
      "organization:skills/h/SKILL.md": { on: false, at: 12 },
    });
    orgSettings.set(`org-1:${SKILL_MARKS_SETTING_KEY}`, {
      "organization:skills/b/SKILL.md": "required",
      "workspace@mail:skills/c/SKILL.md": "optional",
      "workspace@calendar:skills/c/SKILL.md": "required",
      "personal:skills/a/SKILL.md": "required",
      "organization:skills/f/SKILL.md": "mandatory",
    });

    await expect(
      readSkillChoices({ email: "ana@x.com", orgId: "org-1" }),
    ).resolves.toEqual({
      switches: {
        "personal:skills/a/SKILL.md": { on: false, at: 5 },
        "organization:skills/b/SKILL.md": { on: true, at: 6 },
        "workspace:skills/c/SKILL.md": { on: false, at: 7 },
      },
      marks: {
        "organization:skills/b/SKILL.md": "required",
        "workspace:skills/c/SKILL.md": "optional",
      },
    });
  });

  it("reads nothing without a person or an organization", async () => {
    await expect(readSkillChoices({})).resolves.toEqual(NO_SKILL_CHOICES);
  });

  it("saves a Dispatch switch for this app only", async () => {
    await setSkillSwitch(
      { email: "ana@x.com", orgId: null },
      "workspace",
      "skills/c/SKILL.md",
      false,
      42,
    );
    workspaceAppId = "calendar";
    await expect(readSkillChoices({ email: "ana@x.com" })).resolves.toEqual(
      NO_SKILL_CHOICES,
    );
    workspaceAppId = "mail";
    await expect(readSkillChoices({ email: "ana@x.com" })).resolves.toEqual({
      switches: { "workspace:skills/c/SKILL.md": { on: false, at: 42 } },
      marks: {},
    });
  });

  it("keeps a switch on a shared skill to the organization it was made in", async () => {
    const ana = { email: "ana@x.com", orgId: "org-1" };
    await setSkillSwitch(ana, "organization", "skills/b/SKILL.md", false, 1);
    await setSkillSwitch(ana, "personal", "skills/a/SKILL.md", false, 2);
    expect(userSettings.get(`ana@x.com:${SKILL_SWITCHES_SETTING_KEY}`)).toEqual(
      {
        "org-1/organization:skills/b/SKILL.md": { on: false, at: 1 },
        "personal:skills/a/SKILL.md": { on: false, at: 2 },
      },
    );
    // A personal skill is the same in every organization; a shared one isn't.
    await expect(
      readSkillChoices({ email: "ana@x.com", orgId: "org-2" }),
    ).resolves.toEqual({
      switches: { "personal:skills/a/SKILL.md": { on: false, at: 2 } },
      marks: {},
    });
    await expect(
      readSkillChoices({ email: "ana@x.com", orgId: "org-1" }),
    ).resolves.toMatchObject({
      switches: {
        "organization:skills/b/SKILL.md": { on: false, at: 1 },
        "personal:skills/a/SKILL.md": { on: false, at: 2 },
      },
    });
  });

  it("stores no mark for Recommended, the default", async () => {
    await setSkillMark(
      "org-1",
      "organization",
      "skills/b/SKILL.md",
      "required",
    );
    await setSkillMark("org-1", "workspace", "skills/c/SKILL.md", "optional");
    expect(orgSettings.get(`org-1:${SKILL_MARKS_SETTING_KEY}`)).toEqual({
      "organization:skills/b/SKILL.md": "required",
      "workspace@mail:skills/c/SKILL.md": "optional",
    });
    await setSkillMark(
      "org-1",
      "organization",
      "skills/b/SKILL.md",
      "recommended",
    );
    expect(orgSettings.get(`org-1:${SKILL_MARKS_SETTING_KEY}`)).toEqual({
      "workspace@mail:skills/c/SKILL.md": "optional",
    });
  });
});

describe("skillReferenceResource", () => {
  const path = "skills/brand-voice/SKILL.md";
  const resource = (id: string) => ({ id, path }) as any;
  const layer = (scope: "personal" | "shared" | "workspace", id: string) =>
    ({ scope, resource: resource(id) }) as any;
  const effective = {
    path,
    effectiveScope: "personal" as const,
    effectiveResource: resource("mine"),
    layers: [
      layer("personal", "mine"),
      layer("shared", "org"),
      layer("workspace", "dispatch"),
    ],
  };

  it("reads the person's own copy unless a shared one is Required", () => {
    expect(skillReferenceResource(effective, NO_SKILL_CHOICES)?.id).toBe(
      "mine",
    );
    expect(
      skillReferenceResource(effective, {
        switches: {},
        marks: { [`organization:${path}`]: "required" },
      })?.id,
    ).toBe("org");
    expect(
      skillReferenceResource(effective, {
        switches: {},
        marks: { [`workspace:${path}`]: "required" },
      })?.id,
    ).toBe("dispatch");
  });

  it("finds the Required copy at a path, and none when only a mark is left", () => {
    const required = {
      switches: {},
      marks: { [`organization:${path}`]: "required" as const },
    };
    expect(requiredSkillResource(effective, required)?.id).toBe("org");
    expect(requiredSkillResource(effective, NO_SKILL_CHOICES)).toBeNull();
    const ownOnly = { ...effective, layers: [layer("personal", "mine")] };
    expect(requiredSkillResource(ownOnly, required)).toBeNull();
    expect(skillReferenceResource(ownOnly, required)?.id).toBe("mine");
  });

  it("lets a Required Dispatch skill beat the organization's", () => {
    const shared = {
      ...effective,
      effectiveScope: "shared" as const,
      effectiveResource: resource("org"),
      layers: [layer("shared", "org"), layer("workspace", "dispatch")],
    };
    expect(skillReferenceResource(shared, NO_SKILL_CHOICES)?.id).toBe("org");
    expect(
      skillReferenceResource(shared, {
        switches: {},
        marks: { [`workspace:${path}`]: "required" },
      })?.id,
    ).toBe("dispatch");
  });

  it("reads the first copy the person has on, as the prompt does", () => {
    const off = { on: false, at: 1 };
    expect(
      skillReferenceResource(effective, {
        switches: { [`personal:${path}`]: off },
        marks: {},
      })?.id,
    ).toBe("org");
    expect(
      skillReferenceResource(effective, {
        switches: { [`personal:${path}`]: off, [`organization:${path}`]: off },
        marks: {},
      })?.id,
    ).toBe("dispatch");
    // Asked for by name with every copy off, it reads the usual one.
    expect(
      skillReferenceResource(effective, {
        switches: {
          [`personal:${path}`]: off,
          [`organization:${path}`]: off,
          [`workspace:${path}`]: off,
        },
        marks: {},
      })?.id,
    ).toBe("mine");
    expect(
      skillReferenceResource(
        { path, effectiveScope: null, effectiveResource: null, layers: [] },
        NO_SKILL_CHOICES,
      ),
    ).toBeNull();
  });
});

describe("readSkillReference", () => {
  const MINE = "skills/my-release-notes/SKILL.md";
  const ORG = "skills/release-notes/SKILL.md";
  const OTHER = "skills/brand-voice/SKILL.md";
  const DISPATCH = "skills/dispatch-release-notes/SKILL.md";
  const NEWER = "skills/release-notes-v2/SKILL.md";
  const STALE = "skills/old-release-notes/SKILL.md";
  const HIDDEN = "skills/lab-release-notes/SKILL.md";
  // Every copy here but the person's own is the Required one at its path.
  const skillAt = (
    path: string,
    owner: string,
    name: string,
    content: string,
    updatedAt: number,
    visible = true,
  ): ReferencedSkill => ({
    path,
    owner,
    name,
    content,
    updatedAt,
    required: owner !== "ana@x.com",
    visible,
  });
  const files: Record<string, ReferencedSkill> = {
    [MINE]: skillAt(MINE, "ana@x.com", "release-notes", "Mine.", 5),
    [ORG]: skillAt(ORG, "org", "release-notes", "The organization's.", 1),
    [OTHER]: skillAt(OTHER, "org", "brand-voice", "Brand voice.", 1),
    [DISPATCH]: skillAt(
      DISPATCH,
      "dispatch",
      "release-notes",
      "Dispatch's.",
      9,
    ),
    [NEWER]: skillAt(NEWER, "org", "release-notes", "The newer one.", 2),
    // The organization's skill here was deleted; its mark and Ana's copy stay.
    [STALE]: skillAt(STALE, "ana@x.com", "release-notes", "Ana's old one.", 7),
    [HIDDEN]: skillAt(
      HIDDEN,
      "org",
      "release-notes",
      "Behind a lab.",
      3,
      false,
    ),
  };
  const readSkill = vi.fn(async (path: string) => files[path] ?? null);
  const asListed = (skills: ReferencedSkill[]) => skills;
  const requiring = (...paths: string[]) => ({
    switches: {},
    marks: Object.fromEntries(
      paths.map((path) => [`organization:${path}`, "required" as const]),
    ),
  });

  beforeEach(() => readSkill.mockClear());

  it("reports only the visible skill actually selected for the run", async () => {
    const selected = vi.fn();
    await readSkillReference(
      MINE,
      requiring(OTHER, ORG),
      readSkill,
      asListed,
      selected,
    );
    await readSkillReference(
      MINE,
      requiring(HIDDEN),
      readSkill,
      asListed,
      selected,
    );
    expect(selected).toHaveBeenCalledTimes(1);
    expect(selected).toHaveBeenCalledWith(
      expect.objectContaining({ path: ORG }),
    );
  });

  it("reads a Required skill instead of a same-named one at another path", async () => {
    await expect(
      readSkillReference(MINE, requiring(OTHER, ORG), readSkill, asListed),
    ).resolves.toBe("The organization's.");
    await expect(
      readSkillReference(MINE, requiring(OTHER), readSkill, asListed),
    ).resolves.toBe("Mine.");
    await expect(
      readSkillReference(MINE, NO_SKILL_CHOICES, readSkill, asListed),
    ).resolves.toBe("Mine.");
  });

  it("reads a Required skill itself, and nothing when it can't be read", async () => {
    await expect(
      readSkillReference(ORG, requiring(ORG, OTHER), readSkill, asListed),
    ).resolves.toBe("The organization's.");
    await expect(
      readSkillReference(
        "skills/gone/SKILL.md",
        requiring(ORG),
        readSkill,
        asListed,
      ),
    ).resolves.toBeNull();
    // An unreadable Required skill doesn't hide the one asked for.
    await expect(
      readSkillReference(
        MINE,
        requiring("skills/gone/SKILL.md"),
        readSkill,
        asListed,
      ),
    ).resolves.toBe("Mine.");
  });

  it("reads whichever same-named Required skill the prompt's order puts first", async () => {
    const choices = {
      switches: {},
      marks: {
        [`organization:${ORG}`]: "required" as const,
        [`organization:${OTHER}`]: "required" as const,
        [`workspace:${DISPATCH}`]: "required" as const,
        [`organization:${NEWER}`]: "required" as const,
      },
    };
    // Unlike the order the marks were stored in.
    const order = vi.fn((skills: ReferencedSkill[]) =>
      [...skills].sort((a, b) => b.updatedAt - a.updatedAt),
    );
    for (const path of [MINE, ORG, NEWER]) {
      await expect(
        readSkillReference(path, choices, readSkill, order),
      ).resolves.toBe("Dispatch's.");
    }
    // Only the Required skills with the same name are ordered.
    for (const [skills] of order.mock.calls) {
      expect(skills.map((skill) => skill.path).sort()).toEqual(
        [DISPATCH, NEWER, ORG].sort(),
      );
    }
  });

  it("reads nothing for a name a Required skill the prompt can't list holds", async () => {
    await expect(
      readSkillReference(MINE, requiring(HIDDEN), readSkill, asListed),
    ).resolves.toBeNull();
    await expect(
      readSkillReference(HIDDEN, requiring(HIDDEN), readSkill, asListed),
    ).resolves.toBeNull();
    await expect(
      readSkillReference(OTHER, requiring(HIDDEN, OTHER), readSkill, asListed),
    ).resolves.toBe("Brand voice.");
  });

  it("ignores a person's own skill left at a Required path", async () => {
    await expect(
      readSkillReference(MINE, requiring(STALE), readSkill, asListed),
    ).resolves.toBe("Mine.");
    await expect(
      readSkillReference(STALE, requiring(STALE, ORG), readSkill, asListed),
    ).resolves.toBe("The organization's.");
  });

  it("reads Required skills a few at a time", async () => {
    const paths = Array.from(
      { length: 12 },
      (_, index) => `skills/required-${index}/SKILL.md`,
    );
    let reading = 0;
    let most = 0;
    const slowRead = async (path: string) => {
      reading += 1;
      most = Math.max(most, reading);
      await new Promise((resolve) => setTimeout(resolve, 1));
      reading -= 1;
      return files[path] ?? skillAt(path, "org", "other", "Other.", 1);
    };
    await expect(
      readSkillReference(MINE, requiring(...paths), slowRead, asListed),
    ).resolves.toBe("Mine.");
    expect(most).toBeLessThanOrEqual(4);
  });

  it("finds the paths of Required skills from either place, each once", () => {
    expect(
      requiredSkillPaths({
        switches: {},
        marks: {
          [`workspace:${OTHER}`]: "required",
          [`organization:${ORG}`]: "required",
          [`workspace:${ORG}`]: "required",
          [`organization:${MINE}`]: "optional",
        },
      }),
    ).toEqual([OTHER, ORG]);
  });
});

describe("readSkillChoiceCounts", () => {
  it("counts a skill once per run and only in the relevant organization and app", async () => {
    const record = skillUsageRecorder("ana@x.com", "org-1", {
      threadId: "thread-1",
      turnId: "turn-1",
    });
    const path = "skills/a/SKILL.md";
    await Promise.all([
      record("organization", path),
      record("organization", path),
    ]);
    await record("workspace", path);
    await record("personal", path);
    await record("personal", "skills/a/ref/example.md");
    await skillUsageRecorder("ana@x.com", "org-1", {
      threadId: "thread-1",
      turnId: "turn-2",
    })("organization", path);
    expect(await readPersonalSkillUses("ana@x.com", "org-1")).toEqual({
      [`organization:${path}`]: 2,
      [`workspace:${path}`]: 1,
      [`personal:${path}`]: 1,
    });
    workspaceAppId = "calendar";
    expect(await readPersonalSkillUses("ana@x.com", "org-1")).toEqual({
      [`organization:${path}`]: 2,
      [`personal:${path}`]: 1,
    });
    expect(await readPersonalSkillUses("ana@x.com", "org-2")).toEqual({
      [`personal:${path}`]: 1,
    });
  });

  it("counts resumed and overlapping turns once per skill across midnight", async () => {
    const now = vi.spyOn(Date, "now");
    const day = 86_400_000;
    const record = (turnId: string, threadId = "thread-private") =>
      skillUsageRecorder("ana@x.com", "org-1", { threadId, turnId });
    try {
      now.mockReturnValue(41 * day - 1);
      await record("first")("personal", "skills/a.md");
      await record("second")("personal", "skills/a.md");
      now.mockReturnValue(41 * day);
      await record("first")("personal", "skills/a.md");
      await record("first")("personal", "skills/b.md");
      await record("first", "other")("personal", "skills/a.md");
      expect(await readPersonalSkillUses("ana@x.com", "org-1")).toEqual({
        "personal:skills/a.md": 3,
        "personal:skills/b.md": 1,
      });
      const saved = () => userSettings.get("ana@x.com:skill-uses-by-day");
      expect(JSON.stringify(saved())).not.toContain("thread-private");
      now.mockReturnValue(71 * day);
      await record("third")("personal", "skills/a.md");
      expect(Object.keys(saved()?.turns as object)).toHaveLength(1);
    } finally {
      now.mockRestore();
    }
  });
  it("includes today and the previous 29 days", async () => {
    const now = vi.spyOn(Date, "now");
    const day = 86_400_000;
    try {
      for (const n of [1, 2, 31]) {
        now.mockReturnValue(n * day);
        await skillUsageRecorder("ana@x.com", null, {
          threadId: "thread-1",
          turnId: String(n),
        })("personal", "skills/a.md");
      }
      expect(await readPersonalSkillUses("ana@x.com", null)).toEqual({
        "personal:skills/a.md": 2,
      });
      now.mockReturnValue(61 * day);
      expect(await readPersonalSkillUses("ana@x.com", null)).toEqual({});
    } finally {
      now.mockRestore();
    }
  });
  it.each([0, 1, 4])(
    "withholds counts before reading choices for %i members",
    async (size) => {
      mockExecute.mockResolvedValue({
        rows: Array.from({ length: size }, (_, i) => ({
          email: `member${i}@x.com`,
        })),
      });
      expect(await readSkillChoiceCounts("org-1")).toEqual({
        members: 0,
        counts: {},
      });
      expect(mockResourceListOrganization).not.toHaveBeenCalled();
      expect(mockResourceOwnersAtPaths).not.toHaveBeenCalled();
    },
  );

  it("counts each way people chose, never their personal skills", async () => {
    mockExecute.mockResolvedValue({
      rows: [
        { email: "ana@x.com" },
        { email: "bo@x.com" },
        { email: "cy@x.com" },
        { email: "dee@x.com" },
        { email: "eli@x.com" },
      ],
    });
    mockResourceListOrganization.mockResolvedValue([
      { path: "skills/a/SKILL.md" },
      { path: "skills/b/SKILL.md" },
    ]);
    mockResourceList.mockResolvedValue([
      { path: "skills/a/SKILL.md" },
      { path: "skills/c/SKILL.md" },
    ]);
    mockResourceOwnersAtPaths.mockResolvedValue([
      { owner: "bo@x.com", path: "skills/a/SKILL.md" },
      { owner: "cy@x.com", path: "skills/a/SKILL.md" },
      { owner: "cy@x.com", path: "skills/c/SKILL.md" },
      { owner: "ana@x.com", path: "skills/b/SKILL.md" },
    ]);
    userSettings.set(`ana@x.com:${SKILL_SWITCHES_SETTING_KEY}`, {
      "org-1/organization:skills/a/SKILL.md": { on: false, at: 1 },
      "personal:skills/secret/SKILL.md": { on: false, at: 1 },
      "org-1/workspace@mail:skills/c/SKILL.md": { on: true, at: 1 },
    });
    userSettings.set(`bo@x.com:${SKILL_SWITCHES_SETTING_KEY}`, {
      "org-1/organization:skills/a/SKILL.md": { on: false, at: 2 },
      "org-1/workspace@calendar:skills/c/SKILL.md": { on: true, at: 2 },
      // Made in another organization, so not counted here.
      "org-2/organization:skills/b/SKILL.md": { on: false, at: 2 },
      // Not one of this organization's skills.
      "org-1/organization:skills/gone/SKILL.md": { on: false, at: 2 },
      "org-1/organization:context/private.md": { on: false, at: 2 },
    });

    const record = skillUsageRecorder("ana@x.com", "org-1", {
      threadId: "thread-1",
      turnId: "turn-1",
    });
    await record("organization", "skills/a/SKILL.md");
    await record("personal", "skills/a/SKILL.md");
    await record("organization", "skills/gone/SKILL.md");
    await skillUsageRecorder("bo@x.com", "org-1", {
      threadId: "thread-1",
      turnId: "turn-1",
    })("organization", "skills/a/SKILL.md");
    await skillUsageRecorder("ana@x.com", "org-2", {
      threadId: "thread-1",
      turnId: "turn-1",
    })("organization", "skills/a/SKILL.md");
    const counts = await readSkillChoiceCounts("org-1");

    expect(mockResourceList).toHaveBeenCalledWith("__workspace__", "skills/", {
      orgId: "org-1",
    });
    expect(mockResourceOwnersAtPaths).toHaveBeenCalledWith(
      ["ana@x.com", "bo@x.com", "cy@x.com", "dee@x.com", "eli@x.com"],
      ["skills/a/SKILL.md", "skills/b/SKILL.md", "skills/c/SKILL.md"],
    );
    expect(counts).toEqual({
      members: 5,
      uses: { "organization:skills/a/SKILL.md": 2 },
      counts: {
        "organization:skills/a/SKILL.md": { off: 2, on: 0, ownVersions: 2 },
        "organization:skills/b/SKILL.md": { off: 0, on: 0, ownVersions: 1 },
        "workspace:skills/a/SKILL.md": { off: 0, on: 0, ownVersions: 2 },
        "workspace:skills/c/SKILL.md": { off: 0, on: 1, ownVersions: 1 },
      },
    });
    expect(JSON.stringify(counts)).not.toContain("@");
  });
});
