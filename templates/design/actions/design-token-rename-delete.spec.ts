import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  references: vi.fn(),
  data: {} as Record<string, unknown>,
  files: [] as { id: string; content: string }[],
  fileWrites: [] as { fileId: string; content: string }[],
  writes: 0,
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("../server/db/index.js", () => ({}));
vi.mock("../server/lib/design-token-references.js", () => ({
  findTokenReferences: mocks.references,
}));
vi.mock("../server/lib/design-data-mutation.js", () => ({
  mutateDesignData: async ({
    mutate,
    mutateFiles,
  }: {
    mutate: (
      prev: Record<string, unknown>,
      meta: { updatedAt: string },
    ) => Record<string, unknown>;
    mutateFiles?: (
      prev: Record<string, unknown>,
      next: Record<string, unknown>,
      meta: { updatedAt: string; files: { id: string; content: string }[] },
    ) => { fileId: string; content: string }[];
  }) => {
    const next = mutate(mocks.data, { updatedAt: "now" });
    mocks.fileWrites =
      mutateFiles?.(mocks.data, next, {
        updatedAt: "now",
        files: mocks.files,
      }) ?? [];
    mocks.data = next;
    mocks.writes += 1;
    return { data: mocks.data };
  },
}));

import deleteToken from "./delete-design-token.js";
import renameToken from "./rename-design-token.js";

beforeEach(() => {
  mocks.assertAccess.mockReset().mockResolvedValue({});
  mocks.references.mockReset().mockResolvedValue([]);
  mocks.writes = 0;
  mocks.files = [];
  mocks.fileWrites = [];
  mocks.data = {
    tweakSelections: { "--a": "#fff", "--b": "#000" },
    tokenTypes: { "--a": "color" },
    tokenOrder: ["--b", "--a"],
    tokenImportSources: { "--a": "starter" },
  };
});

describe("rename-design-token", () => {
  it("moves the value, type and source to the new name", async () => {
    await renameToken.run({ designId: "d", from: "--a", to: "--c" });
    expect(mocks.data).toMatchObject({
      tweakSelections: {},
      tokens: {
        items: {
          "--c": { value: "#fff", type: "color", source: "starter" },
          "--b": { value: "#000" },
        },
        order: ["--b", "--c"],
      },
    });
    expect(mocks.data).not.toHaveProperty("tokenTypes");
    expect(mocks.assertAccess).toHaveBeenCalledWith("design", "d", "editor");
  });

  it("refuses a name that exists and writes nothing new", async () => {
    await expect(
      renameToken.run({ designId: "d", from: "--a", to: "--b" }),
    ).rejects.toThrow();
    expect(mocks.data).toMatchObject({
      tweakSelections: { "--a": "#fff", "--b": "#000" },
      tokenOrder: ["--b", "--a"],
    });
  });

  // oracle-change: renaming a used token now rewrites its references instead of refusing
  it("rewrites every file that uses the token, leaving longer names alone", async () => {
    mocks.files = [
      {
        id: "f",
        content:
          '<p style="color: var(--a); background: var(--ab)">x</p><style>:root{--a:#fff}</style>',
      },
      { id: "g", content: "<p>no tokens</p>" },
    ];
    await renameToken.run({ designId: "d", from: "--a", to: "--c" });
    expect(mocks.fileWrites).toEqual([
      {
        fileId: "f",
        content:
          '<p style="color: var(--c); background: var(--ab)">x</p><style>:root{--c:#fff}</style>',
      },
    ]);
    expect(mocks.data).toMatchObject({
      tokens: { items: { "--c": { value: "#fff" } } },
    });
  });

  it("fails on an unknown token", async () => {
    await expect(
      renameToken.run({ designId: "d", from: "--zzz", to: "--c" }),
    ).rejects.toThrow();
  });
});

describe("delete-design-token", () => {
  it("removes the token everywhere it is stored", async () => {
    await deleteToken.run({ designId: "d", cssVar: "--a" });
    expect(mocks.data).toMatchObject({
      tweakSelections: {},
      tokens: { items: { "--b": { value: "#000" } }, order: ["--b"] },
    });
    expect(
      (mocks.data as { tokens: { items: object } }).tokens.items,
    ).not.toHaveProperty("--a");
  });

  it("asks before deleting a used token, and deletes it when forced", async () => {
    mocks.references.mockResolvedValue([{ id: "f", filename: "index.html" }]);
    await expect(
      deleteToken.run({ designId: "d", cssVar: "--a" }),
    ).rejects.toThrow(/index\.html/);
    expect(mocks.writes).toBe(0);
    await deleteToken.run({ designId: "d", cssVar: "--a", force: true });
    expect(mocks.writes).toBe(1);
  });
});
