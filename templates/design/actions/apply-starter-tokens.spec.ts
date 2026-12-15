import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  importRun: vi.fn(),
  bundled: vi.fn(),
}));

vi.mock("./import-design-tokens.js", () => ({
  default: { run: mocks.importRun },
}));
vi.mock("../shared/starter-tokens.js", () => ({
  STARTER_TOKENS_FILENAME: "starter-tokens.dtcg.json",
  bundledStarterTokens: mocks.bundled,
}));

import applyStarterTokens from "./apply-starter-tokens.js";

beforeEach(() => {
  mocks.importRun.mockReset().mockResolvedValue({
    designId: "d-1",
    importedCount: 2,
  });
  mocks.bundled.mockReset().mockReturnValue({
    document: { color: { $type: "color", a: { $value: "#fff" } } },
    names: ["color-a", "color-b"],
  });
});

describe("apply-starter-tokens", () => {
  it("applies the bundled file in one import, so a repeat sets the same tokens again", async () => {
    await applyStarterTokens.run({ designId: "d-1" }, undefined);
    const result = await applyStarterTokens.run({ designId: "d-1" }, undefined);
    expect(mocks.importRun).toHaveBeenCalledTimes(2);
    expect(mocks.importRun.mock.calls[0]?.[0]).toEqual(
      mocks.importRun.mock.calls[1]?.[0],
    );
    expect(mocks.importRun.mock.calls[0]?.[0]).toMatchObject({
      designId: "d-1",
      source: "files",
      files: [{ filename: "starter-tokens.dtcg.json" }],
    });
    expect(result.starterTokenCount).toBe(2);
  });

  it("writes nothing when the bundled file is malformed", async () => {
    mocks.bundled.mockImplementation(() => {
      throw new Error("starter tokens invalid");
    });
    await expect(
      applyStarterTokens.run({ designId: "d-1" }, undefined),
    ).rejects.toThrow("starter tokens invalid");
    expect(mocks.importRun).not.toHaveBeenCalled();
  });

  it("passes the importer's failure through without reporting success", async () => {
    mocks.importRun.mockRejectedValue(new Error("forbidden"));
    await expect(
      applyStarterTokens.run({ designId: "d-1" }, undefined),
    ).rejects.toThrow("forbidden");
  });
});
