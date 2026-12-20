import JSZip from "jszip";
import { afterEach, describe, expect, it, vi } from "vitest";

import * as peers from "../shared/optional-peer.js";
import { downloadSkill } from "./skill-download.js";
import { DEFAULT_SKILL_IMPORT_LIMITS } from "./skill-import.js";
import {
  resourceGetMany,
  resourceList,
  SHARED_OWNER,
  type Resource,
} from "./store.js";

vi.mock(import("./store.js"), async (original) => ({
  ...(await original()),
  resourceList: vi.fn<typeof resourceList>(),
  resourceGetMany: vi.fn<typeof resourceGetMany>(),
}));

const user = "reader@example.com";
const org = "example";
const folder = "skills/guide/";
const skill: Resource = {
  id: "guide",
  path: folder + "SKILL.md",
  owner: SHARED_OWNER,
  content: "See the café notes.",
  mimeType: "text/markdown",
  size: 20,
  createdAt: 1,
  updatedAt: 1,
  createdBy: "user",
  visibility: "workspace",
  threadId: null,
  runId: null,
  expiresAt: null,
  metadata: null,
};
const note = { ...skill, id: "note", path: folder + "notes.md" };
const legacy = (scopeId: string) =>
  JSON.stringify({ source: "workspace-files", scope: "org", scopeId });

afterEach(() => {
  vi.restoreAllMocks();
  vi.resetAllMocks();
});

describe("downloadSkill", () => {
  it("archives only this skill's files, preserving text, JSON and binary bytes", async () => {
    const json = {
      ...note,
      id: "json",
      path: folder + "ref/data.json",
      mimeType: "application/json",
      content: '{"name":"café"}',
    };
    const binary = {
      ...note,
      id: "image",
      path: folder + "assets/icon.png",
      mimeType: "image/png",
      content: "AP+A",
    };
    vi.mocked(resourceList).mockResolvedValue([
      skill,
      json,
      binary,
      { ...note, id: "other", owner: user },
      { ...note, id: "neighbor", path: "skills/guidebook/notes.md" },
      { ...note, id: "local-workspace-resource:notes" },
      { ...note, id: "scratch", visibility: "agent_scratch" },
      { ...note, id: "legacy", metadata: legacy(org) },
      { ...note, id: "hidden", metadata: legacy("other") },
      { ...note, id: "nested", path: folder + "sub/skill.md" },
      { ...note, id: "child", path: folder + "sub/secret.md" },
    ]);
    vi.mocked(resourceGetMany).mockResolvedValue([json, binary]);

    const { filename, bytes } = await downloadSkill(skill, user, org);
    const options = { userEmail: user, orgId: org };
    expect(resourceList).toHaveBeenCalledWith(SHARED_OWNER, folder, options);
    expect(resourceGetMany).toHaveBeenCalledWith(["json", "image"], options);
    expect(filename).toBe("guide.zip");
    const zip = await JSZip.loadAsync(bytes);
    expect(Object.keys(zip.files).sort()).toEqual([
      "guide/SKILL.md",
      "guide/assets/icon.png",
      "guide/ref/data.json",
    ]);
    expect(await zip.file("guide/SKILL.md")?.async("string")).toBe(
      skill.content,
    );
    expect(await zip.file("guide/ref/data.json")?.async("string")).toBe(
      json.content,
    );
    expect(
      await zip.file("guide/assets/icon.png")?.async("nodebuffer"),
    ).toEqual(Buffer.from([0, 255, 128]));
  });

  it("wraps a standalone skill without looking up other resources", async () => {
    const { bytes } = await downloadSkill(
      { ...skill, path: "skills/guide.md" },
      user,
      null,
    );
    const zip = await JSZip.loadAsync(bytes);
    expect(Object.keys(zip.files)).toEqual(["guide/SKILL.md"]);
    expect(resourceList).not.toHaveBeenCalled();
    expect(resourceGetMany).not.toHaveBeenCalled();
  });

  it("does not fetch attachments for a folder containing only instructions", async () => {
    vi.mocked(resourceList).mockResolvedValue([skill]);
    const { bytes } = await downloadSkill(skill, user, org);
    expect(Object.keys((await JSZip.loadAsync(bytes)).files)).toEqual([
      "guide/SKILL.md",
    ]);
    expect(resourceGetMany).not.toHaveBeenCalled();
  });

  it.each([
    { visibility: "agent_scratch" as const },
    { metadata: legacy("other") },
  ])(
    "rejects an inaccessible root before listing its files (%j)",
    async (overrides) => {
      await expect(
        downloadSkill({ ...skill, ...overrides }, user, org),
      ).rejects.toMatchObject({ statusCode: 404 });
      expect(resourceList).not.toHaveBeenCalled();
    },
  );

  it.each([
    null,
    { ...note, id: "replaced" },
    { ...note, path: folder + "moved.md" },
    { ...note, visibility: "agent_scratch" as const },
    { ...note, metadata: legacy("other") },
  ])("aborts when an attachment changes after listing (%#)", async (file) => {
    vi.mocked(resourceList).mockResolvedValue([note]);
    vi.mocked(resourceGetMany).mockResolvedValue([file]);
    await expect(downloadSkill(skill, user, org)).rejects.toMatchObject({
      statusCode: 409,
    });
  });

  it.each(["../secret", "a//b", "a\\b", "a:b", "a\0b"])(
    "rejects unsafe archive path %j",
    async (name) => {
      const file = { ...note, path: folder + name };
      vi.mocked(resourceList).mockResolvedValue([file]);
      vi.mocked(resourceGetMany).mockResolvedValue([file]);
      await expect(downloadSkill(skill, user, org)).rejects.toMatchObject({
        statusCode: 422,
      });
    },
  );

  it("checks listed sizes before loading attachments", async () => {
    vi.mocked(resourceList).mockResolvedValue([
      { ...note, size: DEFAULT_SKILL_IMPORT_LIMITS.maxFileBytes + 1 },
    ]);
    await expect(downloadSkill(skill, user, org)).rejects.toMatchObject({
      statusCode: 413,
    });
    expect(resourceGetMany).not.toHaveBeenCalled();
  });

  it("rechecks actual UTF-8 bytes when the listed size is stale", async () => {
    vi.mocked(resourceList).mockResolvedValue([note]);
    vi.mocked(resourceGetMany).mockResolvedValue([
      {
        ...note,
        content: "é".repeat(DEFAULT_SKILL_IMPORT_LIMITS.maxFileBytes / 2 + 1),
      },
    ]);
    await expect(downloadSkill(skill, user, org)).rejects.toMatchObject({
      statusCode: 413,
    });
  });

  it("reports missing ZIP support without disguising other errors", async () => {
    const failure = new Error("unexpected load failure");
    const load = vi
      .spyOn(peers, "loadOptionalPeer")
      .mockRejectedValueOnce(new peers.OptionalPeerDependencyError("jszip"))
      .mockRejectedValueOnce(failure);
    const flat = { ...skill, path: "skills/guide.md" };
    await expect(downloadSkill(flat, user, org)).rejects.toMatchObject({
      statusCode: 501,
    });
    expect(load).toHaveBeenCalledWith("jszip", expect.any(Function));
    await expect(downloadSkill(flat, user, org)).rejects.toBe(failure);
  });
});
