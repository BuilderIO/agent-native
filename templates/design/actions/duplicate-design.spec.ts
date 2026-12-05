import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  let sourceFiles: Array<Record<string, unknown>> = [];

  const insertValues = vi.fn().mockResolvedValue(undefined);
  const insert = vi.fn(() => ({ values: insertValues }));

  const db = {
    insert,
    transaction: vi.fn(async (callback: (tx: unknown) => Promise<void>) => {
      await callback(db);
    }),
  };

  return {
    db,
    insert,
    insertValues,
    sourcePages: [] as Array<{ id: string; name: string; position: number }>,
    readDesignFilesInEditorOrder: vi.fn(async () => sourceFiles),
    setSourceFiles: (files: Array<Record<string, unknown>>) => {
      sourceFiles = files;
    },
    resolveAccess: vi.fn(),
    getRequestUserEmail: vi.fn(() => "user@example.com"),
    getRequestOrgId: vi.fn(() => null),
    eq: vi.fn((left, right) => ({ left, right })),
  };
});

vi.mock("@agent-native/core/sharing", () => ({
  resolveAccess: mocks.resolveAccess,
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestContext: () => undefined,
  getRequestUserEmail: mocks.getRequestUserEmail,
  getRequestOrgId: mocks.getRequestOrgId,
}));

vi.mock("drizzle-orm", () => ({
  eq: mocks.eq,
  sql: vi.fn((strings, ...values) => ({ strings, values })),
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => mocks.db,
  schema: {
    designFiles: { designId: "designFiles.designId" },
    designPages: {},
    designs: {},
  },
}));

vi.mock("../server/lib/design-pages.js", () => ({
  readDesignPages: async () => mocks.sourcePages,
}));

vi.mock("../server/lib/design-file-order.js", () => ({
  readDesignFilesInEditorOrder: mocks.readDesignFilesInEditorOrder,
}));

const track = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/tracking", () => ({ track }));

import action from "./duplicate-design.js";

function setSource(
  design: { id: string; title: string; data?: unknown },
  files: Array<{
    id: string;
    filename: string;
    fileType: string;
    content: string;
  }>,
) {
  mocks.resolveAccess.mockResolvedValue({
    resource: {
      id: design.id,
      title: design.title,
      description: null,
      projectType: "prototype",
      data: design.data ?? "{}",
    },
  });
  mocks.setSourceFiles(
    files.map((f) => ({
      id: f.id,
      designId: design.id,
      filename: f.filename,
      fileType: f.fileType,
      content: f.content,
    })),
  );
}

describe("duplicate-design: fresh ids + node-id annotation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveAccess.mockReset();
    mocks.getRequestUserEmail.mockReturnValue("user@example.com");
    mocks.getRequestOrgId.mockReturnValue(null);
    mocks.sourcePages = [];
  });

  it("copies pages, keeps each file on its page, and renames a page's board", async () => {
    mocks.sourcePages = [
      { id: "pg-1", name: "Home", position: 0 },
      { id: "pg-2", name: "Docs", position: 1 },
    ];
    setSource({ id: "design-src", title: "Original" }, []);
    mocks.setSourceFiles([
      {
        id: "f1",
        filename: "index.html",
        fileType: "html",
        content: "<p>a</p>",
        pageId: null,
      },
      {
        id: "f2",
        filename: "__board__-pg-2.html",
        fileType: "html",
        content: "<p>b</p>",
        pageId: "pg-2",
      },
    ]);

    await action.run({ id: "design-src" });

    const [, pageCall, fileCall] = mocks.insertValues.mock.calls;
    const pages = pageCall?.[0] as Array<{
      id: string;
      name: string;
    }>;
    const files = fileCall?.[0] as Array<{
      filename: string;
      pageId: string | null;
    }>;
    expect(pages.map((page) => page.name)).toEqual(["Home", "Docs"]);
    expect(files[0]?.pageId).toBeNull();
    expect(files[1]?.pageId).toBe(pages[1]?.id);
    expect(files[1]?.filename).toBe(`__board__-${pages[1]?.id}.html`);
  });

  it("assigns a fresh design id and fresh per-file ids, distinct from the source", async () => {
    setSource({ id: "design-src", title: "Original" }, [
      {
        id: "file-src-1",
        filename: "index.html",
        fileType: "html",
        content: "<main><button>Buy</button></main>",
      },
    ]);

    const result = await action.run({ id: "design-src" });

    expect(result.id).not.toBe("design-src");
    expect(result.title).toBe("Copy of Original");

    const designInsert = mocks.insertValues.mock.calls[0]![0] as {
      id: string;
    };
    const fileInsert = (
      mocks.insertValues.mock.calls[1]![0] as Array<{
        id: string;
        designId: string;
      }>
    )[0]!;
    expect(designInsert.id).toBe(result.id);
    expect(designInsert.id).not.toBe("design-src");
    expect(fileInsert.id).not.toBe("file-src-1");
    expect(fileInsert.designId).toBe(result.id);
  });

  it("fills in missing node ids on the duplicated copy without disturbing existing ones", async () => {
    setSource({ id: "design-src", title: "Original" }, [
      {
        id: "file-src-1",
        filename: "index.html",
        fileType: "html",
        content:
          '<main data-agent-native-node-id="an-kept"><button>Buy</button></main>',
      },
    ]);

    await action.run({ id: "design-src" });

    const fileInsert = (
      mocks.insertValues.mock.calls[1]![0] as Array<{ content: string }>
    )[0]!;
    expect(fileInsert.content).toContain('data-agent-native-node-id="an-kept"');
    expect(fileInsert.content).toMatch(
      /<button data-agent-native-node-id="[^"]+">Buy<\/button>/,
    );
  });

  it("copying two designs from the same source never collides on designFiles.id", async () => {
    setSource({ id: "design-src", title: "Original" }, [
      {
        id: "file-src-1",
        filename: "index.html",
        fileType: "html",
        content: "<main>Hi</main>",
      },
    ]);

    const first = await action.run({ id: "design-src" });
    const secondInsertCallsBefore = mocks.insertValues.mock.calls.length;
    const second = await action.run({ id: "design-src" });

    expect(first.id).not.toBe(second.id);
    const firstFileId = (
      mocks.insertValues.mock.calls[1]![0] as Array<{ id: string }>
    )[0]!.id;
    const secondFileId = (
      mocks.insertValues.mock.calls[secondInsertCallsBefore + 1]![0] as Array<{
        id: string;
      }>
    )[0]!.id;
    expect(firstFileId).not.toBe(secondFileId);
  });

  it("writes distinct creation timestamps that keep the copied screens in editor order", async () => {
    const filenames = ["overview.html", "details.html", "checkout.html"];
    setSource(
      { id: "design-src", title: "Original" },
      filenames.map((filename) => ({
        id: `id-${filename}`,
        filename,
        fileType: "html",
        content: "<main>Screen</main>",
      })),
    );

    await action.run({ id: "design-src" });

    const copiedFiles = mocks.insertValues.mock.calls[1]?.[0] as
      | Array<{ filename: string; createdAt: string }>
      | undefined;
    expect(copiedFiles?.map(({ filename }) => filename)).toEqual(filenames);
    const timestamps = copiedFiles?.map(({ createdAt }) => createdAt);
    expect(new Set(timestamps).size).toBe(filenames.length);
    expect(timestamps).toEqual([...(timestamps ?? [])].sort());
  });
});

describe("duplicate-design: localhost credentials", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveAccess.mockReset();
    mocks.getRequestUserEmail.mockReturnValue("user@example.com");
    mocks.getRequestOrgId.mockReturnValue(null);
  });

  it("leaves the source's bridge token, preview token and tunnel URL out of the copy", async () => {
    setSource(
      {
        id: "design-src",
        title: "Original",
        data: JSON.stringify({
          canvasFrames: { "file-src-1": { x: 10, y: 20 } },
          screenMetadata: {
            "file-src-1": {
              bridgeToken: "bridge-token-fixture",
              previewToken: "preview-token-fixture",
              tunnelUrl: "https://tunnel.example.test/preview",
              route: "/pricing",
            },
          },
        }),
      },
      [
        {
          id: "file-src-1",
          filename: "index.html",
          fileType: "html",
          content: "<main>Hi</main>",
        },
      ],
    );

    const result = await action.run({ id: "design-src" });

    const designInsert = mocks.insertValues.mock.calls[0]![0] as {
      data: string;
    };
    const copied = JSON.parse(designInsert.data) as {
      canvasFrames: Record<string, unknown>;
      screenMetadata: Record<string, Record<string, unknown>>;
    };
    expect(designInsert.data).not.toContain("bridge-token-fixture");
    expect(designInsert.data).not.toContain("preview-token-fixture");
    expect(designInsert.data).not.toContain("tunnel.example.test");
    const fileInsert = (
      mocks.insertValues.mock.calls[1]![0] as Array<{ id: string }>
    )[0]!;
    expect(copied.canvasFrames[fileInsert.id]).toEqual({ x: 10, y: 20 });
    expect(copied.screenMetadata["file-src-1"]).toEqual({ route: "/pricing" });
    expect(result.fileCount).toBe(1);
  });

  it("refuses a source whose data cannot be read, and writes nothing", async () => {
    setSource({ id: "design-src", title: "Original", data: "{not json" }, []);

    await expect(action.run({ id: "design-src" })).rejects.toMatchObject({
      errorCode: "design_data_unreadable",
      statusCode: 500,
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });
});

describe("duplicate-design: design_created", () => {
  const createdEvents = () =>
    track.mock.calls.filter(([name]) => name === "design_created");

  beforeEach(() => {
    vi.clearAllMocks();
    track.mockReset();
    mocks.resolveAccess.mockReset();
    mocks.getRequestUserEmail.mockReturnValue("user@example.com");
    mocks.getRequestOrgId.mockReturnValue(null);
    setSource({ id: "design-src", title: "Original" }, [
      {
        id: "file-src-1",
        filename: "index.html",
        fileType: "html",
        content: "<main>Hi</main>",
      },
    ]);
  });

  it("fires once for the copy, naming its source", async () => {
    const result = await action.run({ id: "design-src" }, {
      caller: "frontend",
      actionName: "duplicate-design",
    } as never);

    expect(createdEvents()).toHaveLength(1);
    expect(createdEvents()[0]![1]).toMatchObject({
      output_id: result.id,
      output_type: "design",
      creation_method: "duplicate",
      project_type: "prototype",
      source_design_id: "design-src",
      // oracle-change: Design Systems removed from Design; its assertions no longer apply
    });
  });

  it("does not fire when the source design is not accessible", async () => {
    mocks.resolveAccess.mockResolvedValue(null);

    await expect(action.run({ id: "design-src" })).rejects.toThrow(
      /not found/i,
    );
    expect(createdEvents()).toHaveLength(0);
  });

  it("does not fire when the copy transaction fails", async () => {
    mocks.db.transaction.mockRejectedValueOnce(new Error("insert failed"));

    await expect(action.run({ id: "design-src" })).rejects.toThrow(
      "insert failed",
    );
    expect(createdEvents()).toHaveLength(0);
  });

  it("returns the copy when tracking throws", async () => {
    track.mockImplementation(() => {
      throw new Error("analytics down");
    });

    const result = await action.run({ id: "design-src" });

    expect(result.fileCount).toBe(1);
    expect(track).toHaveBeenCalledTimes(1);
  });
});

describe("duplicate-design: typed refusals", () => {
  async function rejectionFrom(run: () => Promise<unknown>): Promise<unknown> {
    try {
      await run();
    } catch (error) {
      return error;
    }
    throw new Error("Expected run to reject");
  }

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.resolveAccess.mockReset();
    mocks.getRequestUserEmail.mockReturnValue("user@example.com");
    mocks.getRequestOrgId.mockReturnValue(null);
  });

  it("refuses a design the caller cannot see as a typed 404 and writes nothing", async () => {
    mocks.resolveAccess.mockResolvedValue(null);

    const error = await rejectionFrom(() => action.run({ id: "design-gone" }));

    expect(error).toMatchObject({
      errorCode: "design_not_found",
      statusCode: 404,
      message: "Design not found: design-gone",
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("refuses a caller with no signed-in user as a typed 401 and writes nothing", async () => {
    setSource({ id: "design-src", title: "Original" }, []);
    mocks.getRequestUserEmail.mockReturnValue(undefined as never);

    const error = await rejectionFrom(() => action.run({ id: "design-src" }));

    expect(error).toMatchObject({
      errorCode: "unauthenticated",
      statusCode: 401,
      message: "Sign in to duplicate a design.",
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });
});
