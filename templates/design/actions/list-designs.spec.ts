import { beforeEach, describe, expect, it, vi } from "vitest";

interface DesignRow {
  id: string;
  title: string;
  description: string | null;
  projectType: string;
  visibility: string;
  ownerEmail: string;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
}

interface FileRow {
  designId: string;
  filename: string;
  content: string;
  fileType: string;
}

const mocks = vi.hoisted(() => {
  const schema = {
    designs: {
      id: "designs.id",
      title: "designs.title",
      description: "designs.description",
      projectType: "designs.projectType",
      visibility: "designs.visibility",
      ownerEmail: "designs.ownerEmail",
      createdAt: "designs.createdAt",
      updatedAt: "designs.updatedAt",
      archivedAt: "designs.archivedAt",
    },
    designShares: "designShares",
    designFiles: {
      designId: "designFiles.designId",
      filename: "designFiles.filename",
      content: "designFiles.content",
      fileType: "designFiles.fileType",
    },
  };

  return {
    schema,
    requestUserEmail: "owner@example.com" as string | null,
    designRows: [] as DesignRow[],
    fileRows: [] as FileRow[],
    accessFilter: vi.fn(() => ({ kind: "access" })),
    designWhereCalls: [] as unknown[],
    fileWhereCalls: [] as unknown[],
    selectProjections: [] as unknown[],
    pageCalls: [] as Array<{ limit: number; offset: number }>,
    orderByCalls: [] as unknown[][],
  };
});

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestUserEmail: () => mocks.requestUserEmail,
}));

vi.mock("@agent-native/core/sharing", () => ({
  accessFilter: mocks.accessFilter,
}));

const anStudio = vi.hoisted(() => ({
  enabled: false,
  newestCaptures: new Map<string, string>(),
}));
vi.mock("../server/lib/an-studio.js", () => ({
  isAnStudioEnabled: async () => anStudio.enabled,
}));
vi.mock("../server/lib/frame-captures.js", () => ({
  newestCapturedFrameIds: async () => anStudio.newestCaptures,
}));

vi.mock("drizzle-orm", () => ({
  and: (...conditions: unknown[]) => ({ kind: "and", conditions }),
  desc: (column: unknown) => ({ kind: "desc", column }),
  asc: (column: unknown) => ({ kind: "asc", column }),
  eq: (column: unknown, value: unknown) => ({ kind: "eq", column, value }),
  isNull: (column: unknown) => ({ kind: "isNull", column }),
  isNotNull: (column: unknown) => ({ kind: "isNotNull", column }),
  inArray: (column: unknown, values: unknown[]) => ({
    kind: "inArray",
    column,
    values,
  }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({
    kind: "sql",
    strings: [...strings],
    values,
  }),
}));

function findNode(
  value: unknown,
  kind: string,
): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object") return undefined;
  if ((value as { kind?: string }).kind === kind) {
    return value as Record<string, unknown>;
  }
  for (const child of Object.values(value)) {
    const found = findNode(child, kind);
    if (found) return found;
  }
  return undefined;
}

function predicateValues(value: unknown): unknown[] {
  if (!value || typeof value !== "object") return [];
  const ownValues = Object.prototype.hasOwnProperty.call(value, "values")
    ? (value as { values?: unknown }).values
    : undefined;
  return [
    ...(Array.isArray(ownValues) ? ownValues : []),
    ...Object.values(value).flatMap(predicateValues),
  ];
}

function filteredDesignRows(predicate: unknown): DesignRow[] {
  let rows = mocks.designRows.filter((row) =>
    findNode(predicate, "isNotNull") ? !!row.archivedAt : !row.archivedAt,
  );
  const values = predicateValues(predicate);
  const searchPattern = values.find(
    (value): value is string =>
      typeof value === "string" && value.startsWith("%") && value.endsWith("%"),
  );
  if (searchPattern) {
    const search = searchPattern.slice(1, -1).replace(/\\([\\%_])/g, "$1");
    rows = rows.filter((row) => row.title.toLowerCase().includes(search));
  }
  if (JSON.stringify(predicate).includes("ownerEmail")) {
    const owner = values.find(
      (value): value is string =>
        typeof value === "string" && value.includes("@"),
    );
    if (owner) {
      rows = rows.filter(
        (row) => row.ownerEmail.trim().toLowerCase() === owner,
      );
    }
  }
  return rows;
}

const db = {
  select: (projection: unknown) => {
    mocks.selectProjections.push(projection);
    return {
      from: (table: unknown) => ({
        where: (predicate: unknown) => {
          if (table === mocks.schema.designs) {
            mocks.designWhereCalls.push(predicate);
            const rows = filteredDesignRows(predicate);
            if (
              projection &&
              typeof projection === "object" &&
              "count" in projection
            ) {
              return Promise.resolve([{ count: rows.length }]);
            }
            return {
              orderBy: (...order: unknown[]) => {
                mocks.orderByCalls.push(order);
                const query = {
                  limit: (limit: number) => ({
                    offset: (offset: number) => {
                      mocks.pageCalls.push({ limit, offset });
                      return Promise.resolve(
                        rows.slice(offset, offset + limit),
                      );
                    },
                  }),
                  then: (
                    resolve: (value: DesignRow[]) => unknown,
                    reject: (reason: unknown) => unknown,
                  ) => Promise.resolve(rows).then(resolve, reject),
                };
                return query;
              },
            };
          }

          mocks.fileWhereCalls.push(predicate);
          const ids = findNode(predicate, "inArray")?.values as
            | string[]
            | undefined;
          return Promise.resolve(
            ids
              ? mocks.fileRows.filter((row) => ids.includes(row.designId))
              : mocks.fileRows,
          );
        },
      }),
    };
  },
};

vi.mock("../server/db/index.js", () => ({
  getDb: () => db,
  schema: mocks.schema,
}));

import action from "./list-designs.js";

function design(
  id: string,
  title: string,
  ownerEmail = "owner@example.com",
): DesignRow {
  return {
    id,
    title,
    description: null,
    projectType: "prototype",
    visibility: "private",
    ownerEmail,
    createdAt: "2026-08-26T00:00:00.000Z",
    updatedAt: "2026-08-26T00:00:00.000Z",
  };
}

beforeEach(() => {
  mocks.requestUserEmail = "owner@example.com";
  mocks.designRows = [];
  mocks.fileRows = [];
  mocks.designWhereCalls = [];
  mocks.fileWhereCalls = [];
  mocks.selectProjections = [];
  mocks.pageCalls = [];
  mocks.orderByCalls = [];
  vi.clearAllMocks();
});

describe("list-designs", () => {
  it("excludes archived designs by default and lists only them when archived is true", async () => {
    mocks.designRows = [
      design("live", "Live"),
      { ...design("old", "Old"), archivedAt: "2026-09-01T00:00:00.000Z" },
    ];

    const live = await action.run({});
    expect(live.designs.map((item) => item.id)).toEqual(["live"]);

    const archived = await action.run({ archived: true });
    expect(archived.designs.map((item) => item.id)).toEqual(["old"]);
    expect(archived.totalCount).toBe(1);
  });

  it("points an agent at navigate for showing the matches, since a read cannot move the view", () => {
    expect(action.tool.description).toMatch(
      /navigate with view=list and search/,
    );
  });

  it("returns a bounded page with total count metadata without selecting data", async () => {
    mocks.designRows = [
      design("design-1", "One"),
      design("design-2", "Two"),
      design("design-3", "Three"),
      design("design-4", "Four"),
      design("design-5", "Five"),
    ];

    const result = await action.run({
      page: 2,
      pageSize: 2,
      includePreview: "false",
    });

    expect(result.designs.map((item) => item.id)).toEqual([
      "design-3",
      "design-4",
    ]);
    expect(result).toMatchObject({
      count: 5,
      totalCount: 5,
      hasMore: true,
      page: 2,
      pageSize: 2,
      totalPages: 3,
    });
    expect(mocks.pageCalls).toEqual([{ limit: 2, offset: 2 }]);
    const designProjection = mocks.selectProjections.find(
      (projection) =>
        projection && typeof projection === "object" && "id" in projection,
    );
    expect(designProjection).not.toHaveProperty("data");
  });

  it("bounds no-argument callers to the first lightweight page", async () => {
    mocks.designRows = Array.from({ length: 13 }, (_, index) =>
      design(`design-${index + 1}`, `Design ${index + 1}`),
    );

    const result = await action.run({});

    expect(result.designs).toHaveLength(12);
    expect(result.designs[0]?.id).toBe("design-1");
    expect(result.designs.at(-1)?.id).toBe("design-12");
    expect(result).toMatchObject({
      count: 13,
      totalCount: 13,
      hasMore: true,
      page: 1,
      pageSize: 12,
      totalPages: 2,
    });
    expect(mocks.pageCalls).toEqual([{ limit: 12, offset: 0 }]);
  });

  it("keeps lightweight UI pickers bounded and normalizes pagination metadata", async () => {
    mocks.designRows = Array.from({ length: 51 }, (_, index) =>
      design(`design-${index + 1}`, `Design ${index + 1}`),
    );

    const result = await action.run({
      includeAll: true,
      page: 2,
      pageSize: 1,
    });

    expect(result.designs).toHaveLength(50);
    expect(result.designs[0]?.id).toBe("design-1");
    expect(result.designs.at(-1)?.id).toBe("design-50");
    expect(result).toMatchObject({
      count: 51,
      totalCount: 51,
      hasMore: true,
      page: 1,
      pageSize: 50,
      totalPages: 2,
    });
    expect(mocks.pageCalls).toEqual([{ limit: 50, offset: 0 }]);
  });

  it("applies Mine to the authenticated owner while retaining access scoping", async () => {
    mocks.designRows = [
      design("mine", "Mine", "Owner@Example.com"),
      design("shared", "Shared", "teammate@example.com"),
    ];

    const result = await action.run({
      createdBy: "me",
      page: 1,
      pageSize: 10,
      includePreview: "false",
    });

    expect(result.designs.map((item) => item.id)).toEqual(["mine"]);
    expect(mocks.accessFilter).toHaveBeenCalledWith(
      mocks.schema.designs,
      mocks.schema.designShares,
    );
    expect(JSON.stringify(mocks.designWhereCalls[0])).toContain(
      "owner@example.com",
    );
  });

  it("filters titles before pagination and only queries previews for the current page", async () => {
    mocks.designRows = [
      design("design-1", "Alpha one"),
      design("design-2", "Beta"),
      design("design-3", "Alpha two"),
    ];
    mocks.fileRows = [
      {
        designId: "design-1",
        filename: "index.html",
        content: "<main>one</main>",
        fileType: "html",
      },
      {
        designId: "design-3",
        filename: "index.html",
        content: "<main>two</main>",
        fileType: "html",
      },
    ];

    const result = await action.run({
      search: "alpha",
      page: 2,
      pageSize: 1,
      includePreview: "true",
    });

    expect(result.designs).toMatchObject([
      { id: "design-3", previewHtml: "<main>two</main>" },
    ]);
    expect(result).toMatchObject({
      count: 2,
      totalCount: 2,
      hasMore: false,
      page: 2,
      totalPages: 2,
    });
    expect(JSON.stringify(mocks.designWhereCalls[0])).toContain("%alpha%");
    expect(JSON.stringify(mocks.fileWhereCalls[0])).toContain("design-3");
    expect(JSON.stringify(mocks.fileWhereCalls[0])).not.toContain("design-1");
  });

  it("does not use the reserved board file as a preview fallback", async () => {
    mocks.designRows = [design("design-1", "Canvas")];
    mocks.fileRows = [
      {
        designId: "design-1",
        filename: "__board__.html",
        content: "<main>Board</main>",
        fileType: "html",
      },
      {
        designId: "design-1",
        filename: "home.html",
        content: "<main>Visible screen</main>",
        fileType: "html",
      },
    ];

    const result = await action.run({ includePreview: "true" });

    expect(result.designs[0]?.previewHtml).toBe("<main>Visible screen</main>");
  });

  it("orders by last modified, newest first, unless told otherwise", async () => {
    mocks.designRows = [design("one", "Alpha")];
    await action.run({});
    expect(
      mocks.orderByCalls[0]?.map((o) => (o as { kind: string }).kind),
    ).toEqual(["desc", "desc"]);
  });

  it("sorts alphabetically ascending by default and honors an explicit order", async () => {
    mocks.designRows = [design("one", "Alpha")];
    await action.run({ sortBy: "alphabetical" });
    await action.run({ sortBy: "created", order: "asc" });
    expect(
      mocks.orderByCalls[0]?.map((o) => (o as { kind: string }).kind),
    ).toEqual(["asc", "asc"]);
    const created = mocks.orderByCalls[1]?.[0] as { column: unknown };
    expect(created.column).toBe(mocks.schema.designs.createdAt);
    expect((mocks.orderByCalls[1]?.[0] as { kind: string }).kind).toBe("asc");
  });

  it("shows an app's newest captured screen, not its running-app address, with an-studio on", async () => {
    mocks.designRows = [design("design-1", "App")];
    mocks.fileRows = [
      {
        id: "app",
        designId: "design-1",
        filename: "index.html",
        content: "https://app.example.com/",
        fileType: "html",
      },
      {
        id: "older",
        designId: "design-1",
        filename: "index-capture.html",
        content: "<main>Older</main>",
        fileType: "html",
      },
      {
        id: "newer",
        designId: "design-1",
        filename: "settings-capture.html",
        content: "<main>Newer</main>",
        fileType: "html",
      },
    ];
    anStudio.newestCaptures = new Map([["design-1", "newer"]]);

    anStudio.enabled = false;
    const before = await action.run({ includePreview: "true" });
    anStudio.enabled = true;
    const after = await action.run({ includePreview: "true" });
    anStudio.enabled = false;

    expect(before.designs[0]?.previewHtml).toBe("https://app.example.com/");
    expect(after.designs[0]?.previewHtml).toBe("<main>Newer</main>");
  });
});
