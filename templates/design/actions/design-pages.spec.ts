import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  assertAccess: vi.fn(),
  pages: [] as Array<{ id: string; name: string; position: number }>,
  files: [] as Array<{
    id: string;
    filename: string;
    pageId: string | null;
  }>,
  deletedFileIds: [] as unknown[],
  deleted: 0,
  update: vi.fn(),
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));
vi.mock("drizzle-orm", () => ({
  and: (...parts: unknown[]) => parts,
  or: (...parts: unknown[]) => parts,
  isNull: (column: unknown) => ({ column, value: null }),
  notInArray: (column: unknown, values: unknown[]) => ({
    column,
    exclude: values,
  }),
  inArray: (_column: unknown, values: unknown[]) => values,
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
      id: "designFiles.id",
      filename: "designFiles.filename",
      pageId: "designFiles.pageId",
      designId: "designFiles.designId",
    },
    designPages: { id: "designPages.id", designId: "designPages.designId" },
  },
  getDb: () => ({
    select: () => ({ from: () => ({ where: async () => mocks.files }) }),
    delete: () => ({
      where: async (condition: unknown) => {
        mocks.deleted += 1;
        mocks.deletedFileIds.push(condition);
      },
    }),
    transaction: (run: (tx: unknown) => Promise<void>) =>
      run({
        update: (table: unknown) => ({
          set: (values: unknown) => ({
            where: (where: unknown) => mocks.update(table, values, where),
          }),
        }),
      }),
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
  mocks.update.mockReset();
  mocks.deleted = 0;
  mocks.deletedFileIds = [];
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
    mocks.files = [{ id: "f1", filename: "index.html", pageId: null }];
    await expect(
      deletePage.run({ designId: "d", pageId: "p1" }),
    ).rejects.toThrow();
    mocks.files = [{ id: "f2", filename: "docs.html", pageId: "p2" }];
    await expect(
      deletePage.run({ designId: "d", pageId: "p2" }),
    ).rejects.toThrow();
    expect(mocks.deleted).toBe(0);
  });

  it("deletes a page whose only file is its own board, along with that board", async () => {
    mocks.files = [
      { id: "b1", filename: "__board__.html", pageId: null },
      { id: "b2", filename: "__board__-p2.html", pageId: "p2" },
    ];
    await deletePage.run({ designId: "d", pageId: "p2" });
    expect(mocks.deleted).toBe(2);
    expect(JSON.stringify(mocks.deletedFileIds[0])).toContain("b2");
    expect(JSON.stringify(mocks.deletedFileIds[0])).not.toContain("b1");
  });
});

describe("reorder-design-pages", () => {
  it("keeps unassigned files on their original page when another page moves first", async () => {
    await reorder.run({ designId: "d", pageIds: ["p2", "p1"] });
    expect(mocks.update).toHaveBeenCalledWith(
      expect.objectContaining({ id: "designFiles.id" }),
      { pageId: "p1" },
      [
        { column: "designFiles.designId", value: "d" },
        [
          { column: "designFiles.pageId", value: null },
          { column: "designFiles.pageId", exclude: ["p2", "p1"] },
        ],
      ],
    );
  });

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
