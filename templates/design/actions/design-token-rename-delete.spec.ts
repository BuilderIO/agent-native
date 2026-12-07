import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  references: vi.fn(),
  data: {} as Record<string, unknown>,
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
  }: {
    mutate: (
      prev: Record<string, unknown>,
      meta: { updatedAt: string },
    ) => Record<string, unknown>;
  }) => {
    mocks.data = mutate(mocks.data, { updatedAt: "now" });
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
      tweakSelections: { "--c": "#fff", "--b": "#000" },
      tokenTypes: { "--c": "color" },
      tokenOrder: ["--b", "--c"],
      tokenImportSources: { "--c": "starter" },
    });
    expect(mocks.assertAccess).toHaveBeenCalledWith("design", "d", "editor");
  });

  it("refuses a name that exists and writes nothing new", async () => {
    await expect(
      renameToken.run({ designId: "d", from: "--a", to: "--b" }),
    ).rejects.toThrow();
    expect(mocks.data).toMatchObject({
      tweakSelections: { "--a": "#fff", "--b": "#000" },
    });
  });

  it("refuses to orphan a token a file still uses", async () => {
    mocks.references.mockResolvedValue([{ id: "f", filename: "index.html" }]);
    await expect(
      renameToken.run({ designId: "d", from: "--a", to: "--c" }),
    ).rejects.toThrow(/index\.html/);
    expect(mocks.writes).toBe(0);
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
      tweakSelections: { "--b": "#000" },
      tokenTypes: {},
      tokenOrder: ["--b"],
      tokenImportSources: {},
    });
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
