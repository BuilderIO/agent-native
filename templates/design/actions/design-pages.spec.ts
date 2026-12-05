import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  pages: [] as Array<{ id: string; name: string; position: number }>,
  files: [] as Array<{ pageId: string | null }>,
  deleted: 0,
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("drizzle-orm", () => ({
  and: (...parts: unknown[]) => parts,
  eq: (column: unknown, value: unknown) => ({ column, value }),
}));
vi.mock("../server/lib/design-pages.js", async () => ({
  ensureDesignPages: async () => mocks.pages,
  effectivePageId: (
    pageId: string | null | undefined,
    pages: Array<{ id: string }>,
  ) =>
    pageId && pages.some((p) => p.id === pageId)
      ? pageId
      : (pages.at(0)?.id ?? ""),
}));
vi.mock("../server/db/index.js", () => ({
  schema: {
    designFiles: {
      pageId: "designFiles.pageId",
      designId: "designFiles.designId",
    },
    designPages: { id: "designPages.id", designId: "designPages.designId" },
  },
  getDb: () => ({
    select: () => ({ from: () => ({ where: async () => mocks.files }) }),
    delete: () => ({
      where: async () => {
        mocks.deleted += 1;
      },
    }),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
  }),
}));

import deletePage from "./delete-design-page.js";
import reorder from "./reorder-design-pages.js";

beforeEach(() => {
  mocks.assertAccess.mockReset().mockResolvedValue({});
  mocks.pages = [
    { id: "p1", name: "Home", position: 0 },
    { id: "p2", name: "Docs", position: 1 },
  ];
  mocks.files = [];
  mocks.deleted = 0;
});

describe("delete-design-page", () => {
  it("requires editor access and deletes an empty page", async () => {
    await deletePage.run({ designId: "d", pageId: "p2" });
    expect(mocks.assertAccess).toHaveBeenCalledWith("design", "d", "editor");
    expect(mocks.deleted).toBe(1);
  });

  it("keeps the last page", async () => {
    mocks.pages = mocks.pages.slice(0, 1);
    await expect(
      deletePage.run({ designId: "d", pageId: "p1" }),
    ).rejects.toThrow();
    expect(mocks.deleted).toBe(0);
  });

  it("refuses a page that still holds frames, counting unassigned ones on the first page", async () => {
    mocks.files = [{ pageId: null }];
    await expect(
      deletePage.run({ designId: "d", pageId: "p1" }),
    ).rejects.toThrow();
    mocks.files = [{ pageId: "p2" }];
    await expect(
      deletePage.run({ designId: "d", pageId: "p2" }),
    ).rejects.toThrow();
    expect(mocks.deleted).toBe(0);
  });
});

describe("reorder-design-pages", () => {
  it("needs every page exactly once", async () => {
    await expect(
      reorder.run({ designId: "d", pageIds: ["p1"] }),
    ).rejects.toThrow();
    await expect(
      reorder.run({ designId: "d", pageIds: ["p1", "p1"] }),
    ).rejects.toThrow();
    expect(await reorder.run({ designId: "d", pageIds: ["p2", "p1"] })).toEqual(
      {
        pageIds: ["p2", "p1"],
      },
    );
  });
});
