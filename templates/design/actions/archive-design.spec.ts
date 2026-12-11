import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  sets: [] as Array<Record<string, unknown>>,
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("drizzle-orm", () => ({
  eq: (column: unknown, value: unknown) => ({ column, value }),
}));
vi.mock("../server/db/index.js", () => ({
  schema: { designs: { id: "designs.id" } },
  getDb: () => ({
    update: () => ({
      set: (values: Record<string, unknown>) => {
        mocks.sets.push(values);
        return { where: () => Promise.resolve() };
      },
    }),
  }),
}));

import archive from "./archive-design.js";
import restore from "./restore-design-from-archive.js";

beforeEach(() => {
  mocks.sets = [];
  mocks.assertAccess.mockReset();
});

describe("archive-design", () => {
  it("requires editor access and stamps archivedAt", async () => {
    mocks.assertAccess.mockResolvedValue({ resource: { archivedAt: null } });
    const result = await archive.run({ id: "d-1" });
    expect(mocks.assertAccess).toHaveBeenCalledWith("design", "d-1", "editor");
    expect(result.archivedAt).toEqual(expect.any(String));
    expect(mocks.sets).toEqual([{ archivedAt: result.archivedAt }]);
  });

  it("writes nothing when the caller lacks access", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("forbidden"));
    await expect(archive.run({ id: "d-1" })).rejects.toThrow("forbidden");
    expect(mocks.sets).toEqual([]);
  });

  it("keeps the original timestamp when already archived", async () => {
    mocks.assertAccess.mockResolvedValue({
      resource: { archivedAt: "2026-09-01T00:00:00.000Z" },
    });
    expect(await archive.run({ id: "d-1" })).toEqual({
      id: "d-1",
      archivedAt: "2026-09-01T00:00:00.000Z",
    });
    expect(mocks.sets).toEqual([]);
  });
});

describe("restore-design-from-archive", () => {
  it("requires editor access and clears archivedAt", async () => {
    mocks.assertAccess.mockResolvedValue({ resource: {} });
    expect(await restore.run({ id: "d-1" })).toEqual({
      id: "d-1",
      archivedAt: null,
    });
    expect(mocks.assertAccess).toHaveBeenCalledWith("design", "d-1", "editor");
    expect(mocks.sets).toEqual([{ archivedAt: null }]);
  });

  it("writes nothing when the caller lacks access", async () => {
    mocks.assertAccess.mockRejectedValue(new Error("forbidden"));
    await expect(restore.run({ id: "d-1" })).rejects.toThrow("forbidden");
    expect(mocks.sets).toEqual([]);
  });
});
