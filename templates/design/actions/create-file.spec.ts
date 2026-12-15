import { readFileSync } from "node:fs";

import type { ActionRunContext } from "@agent-native/core/action";
import { QueryClient } from "@tanstack/react-query";
import { transformSync } from "esbuild";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createHubSpotEmailHtml } from "../shared/hubspot-email.js";

const mocks = vi.hoisted(() => {
  let existingRows: Array<Record<string, unknown>> = [];
  let restoreClaimRows: Array<Record<string, unknown>> = [];
  let captureRows: Array<Record<string, unknown>> = [];
  let selectedTable: unknown;
  let updatedTable: unknown;
  let updateValues: Record<string, unknown> = {};
  let whereCondition:
    | {
        and?: Array<{ left?: unknown; right?: unknown }>;
        left?: unknown;
        right?: unknown;
      }
    | undefined;

  const schema = {
    designFrameCaptures: {
      designId: "designFrameCaptures.designId",
      frameId: "designFrameCaptures.frameId",
      capturedAt: "designFrameCaptures.capturedAt",
    },
    designFiles: {
      id: "designFiles.id",
      designId: "designFiles.designId",
      filename: "designFiles.filename",
      fileType: "designFiles.fileType",
      content: "designFiles.content",
      createdAt: "designFiles.createdAt",
    },
    designs: { id: "designs.id", data: "designs.data" },
    designScreenRestoreClaims: {
      id: "designScreenRestoreClaims.id",
      designId: "designScreenRestoreClaims.designId",
      sourceFileId: "designScreenRestoreClaims.sourceFileId",
      snapshot: "designScreenRestoreClaims.snapshot",
      consumedAt: "designScreenRestoreClaims.consumedAt",
      restoredFileId: "designScreenRestoreClaims.restoredFileId",
    },
  };

  const designRow: Record<string, unknown> = {
    id: "design-1",
    data: "{}",
  };
  const matchingRows = (condition = whereCondition, table = selectedTable) => {
    const conditions = condition?.and ?? (condition ? [condition] : []);
    const sourceRows =
      table === schema.designScreenRestoreClaims
        ? restoreClaimRows
        : table === schema.designFrameCaptures
          ? captureRows
          : table === schema.designs
            ? [designRow]
            : existingRows;
    return sourceRows.filter((row) =>
      conditions.every((condition) => {
        const column = String(condition.left).split(".").pop();
        if (!column) return true;
        if ("isNull" in condition) return row[column] == null;
        return row[column] === condition.right;
      }),
    );
  };

  const selectChain = {
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(),
    for: vi.fn(),
    orderBy: vi.fn(),
    then: vi.fn(),
  };
  selectChain.from.mockImplementation((table) => {
    selectedTable = table;
    return selectChain;
  });
  selectChain.where.mockImplementation((condition) => {
    whereCondition = condition;
    return selectChain;
  });
  selectChain.limit.mockImplementation(() => Promise.resolve(matchingRows()));
  selectChain.for.mockImplementation(() => selectChain);
  selectChain.orderBy.mockImplementation(() => selectChain);
  selectChain.then.mockImplementation((resolve, reject) =>
    Promise.resolve(matchingRows()).then(resolve, reject),
  );

  const insertValues = vi.fn().mockResolvedValue(undefined);
  const insert = vi.fn(() => ({ values: insertValues }));

  const updateChain = {
    set: vi.fn(),
    where: vi.fn(),
    returning: vi.fn(),
  };
  updateChain.set.mockImplementation((values) => {
    updateValues = values;
    return updateChain;
  });
  updateChain.where.mockImplementation((condition) => {
    whereCondition = condition;
    if (updatedTable === schema.designScreenRestoreClaims) return updateChain;
    if (updatedTable === schema.designs) {
      const [row] = matchingRows(whereCondition, updatedTable);
      if (row) {
        Object.assign(row, updateValues);
        if (typeof updateValues.data === "string") {
          designData = JSON.parse(updateValues.data) as Record<string, unknown>;
        }
      }
    }
    return Promise.resolve(undefined);
  });
  updateChain.returning.mockImplementation(() => {
    const [row] = matchingRows(whereCondition, updatedTable);
    if (!row) return Promise.resolve([]);
    Object.assign(row, updateValues);
    return Promise.resolve([{ id: row.id }]);
  });
  const update = vi.fn((table) => {
    updatedTable = table;
    return updateChain;
  });

  const tx = {
    select: vi.fn(() => {
      whereCondition = undefined;
      return selectChain;
    }),
    insert,
    update,
    execute: vi.fn().mockResolvedValue({ rows: [] }),
  };

  const db = {
    select: vi.fn(() => {
      whereCondition = undefined;
      return selectChain;
    }),
    insert,
    update,
    transaction: vi.fn(async (callback) => callback(tx)),
  };

  let designData: Record<string, unknown> = {};

  return {
    db,
    schema,
    insert,
    insertValues,
    updateChain,
    setExistingRows: (rows: Array<Record<string, unknown>>) => {
      existingRows = rows.map((row) => ({ content: "", ...row }));
    },
    setRestoreClaimRows: (rows: Array<Record<string, unknown>>) => {
      restoreClaimRows = rows.map((row) => ({
        sourceFileId: "source-file-1",
        ...row,
      }));
    },
    setCaptureRows: (rows: Array<Record<string, unknown>>) => {
      captureRows = rows;
    },
    getRestoreClaimRows: () => restoreClaimRows,
    getDesignData: () => designData,
    setDesignData: (data: Record<string, unknown>) => {
      designData = data;
      designRow.data = JSON.stringify(data);
    },
    assertAccess: vi.fn().mockResolvedValue(undefined),
    track: vi.fn(),
    seedFromText: vi.fn().mockResolvedValue(undefined),
    and: vi.fn((...args) => ({ and: args })),
    eq: vi.fn((left, right) => ({ left, right })),
    mutateDesignData: vi.fn(),
  };
});

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: mocks.assertAccess,
}));

vi.mock("@agent-native/core/tracking", () => ({
  track: mocks.track,
}));

vi.mock("@agent-native/core/collab", () => ({
  seedFromText: mocks.seedFromText,
}));

vi.mock("drizzle-orm", () => ({
  and: mocks.and,
  eq: mocks.eq,
  desc: vi.fn((column) => column),
  isNull: vi.fn((left) => ({ left, isNull: true })),
  sql: vi.fn((strings, ...values) => ({ strings, values })),
}));

vi.mock("../server/db/index.js", () => ({
  getDb: () => mocks.db,
  schema: mocks.schema,
}));

vi.mock("../server/lib/design-data-mutation.js", () => ({
  mutateDesignData: mocks.mutateDesignData,
}));

import { insertAtFileOrderIndex } from "../app/pages/design-editor/history";
import { readDesignEditorSource } from "../app/pages/design-editor/read-design-editor-source";
import { screenRestoreContentHashes } from "../server/lib/screen-restore-claims.js";
import { ensureCodeLayerNodeIdsInHtml } from "../shared/code-layer.js";
import { annotateScreenHtmlForPersist } from "../shared/screen-annotation.js";
import action from "./create-file.js";

function loadOptimisticCreatedFileInsertion(
  queryClient: QueryClient,
  historyFilesRef: { current: Array<{ id: string; content: string }> } = {
    current: [],
  },
  sourceLoader: {
    prime: (id: string, file: { content: string; updatedAt: string }) => void;
  } = { prime: () => {} },
) {
  const source = readDesignEditorSource();
  const start = source.indexOf(
    "const optimisticallyInsertCreatedFile = useCallback(",
  );
  const end = source.indexOf("\n  const focusCreatedScreen", start);
  if (start < 0 || end < 0) {
    throw new Error("Could not extract created-file optimistic cache callback");
  }
  const callback = transformSync(source.slice(start, end), {
    loader: "tsx",
    format: "cjs",
  }).code;
  const create = new Function(
    "useCallback",
    "id",
    "queryClient",
    "currentPageId",
    "annotateScreenHtmlForPersist",
    "insertAtFileOrderIndex",
    "historyFilesRef",
    "designMetadataQueryKey",
    "sourceLoader",
    `${callback}\nreturn optimisticallyInsertCreatedFile;`,
  );
  return create(
    (value: unknown) => value,
    "design-1",
    queryClient,
    null,
    annotateScreenHtmlForPersist,
    insertAtFileOrderIndex,
    historyFilesRef,
    (id: string) => ["action", "get-design", { id, includeFileContent: false }],
    sourceLoader,
  ) as (args: {
    fileId: string;
    filename: string;
    fileType: "html";
    content: string;
    result?: Record<string, unknown> | null;
  }) => void;
}

// oracle-change: the optimistic callback now stamps the current page, supplied here as none
describe("create-file: node-id annotation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.setExistingRows([]);
    mocks.setRestoreClaimRows([]);
    mocks.setDesignData({});
    mocks.assertAccess.mockResolvedValue(undefined);
    mocks.mutateDesignData.mockImplementation(
      async (options: {
        mutate: (
          current: Record<string, unknown>,
          context: { updatedAt: string },
        ) => Record<string, unknown>;
        isApplied: (current: Record<string, unknown>) => boolean;
      }) => {
        const updatedAt = "2026-09-04T00:00:00.000Z";
        const next = options.mutate(mocks.getDesignData(), { updatedAt });
        mocks.setDesignData(next);
        expect(options.isApplied(next)).toBe(true);
        return { data: next, updatedAt };
      },
    );
  });

  it("stamps missing data-agent-native-node-id attributes on new HTML content", async () => {
    await action.run({
      designId: "design-1",
      filename: "index.html",
      content: "<main><button>Buy</button></main>",
      fileType: "html",
    });

    const insertedValues = mocks.insertValues.mock.calls[0]![0] as {
      content: string;
    };
    expect(insertedValues.content).toContain("data-agent-native-node-id");
    expect(insertedValues.content).toContain("<main");
    expect(insertedValues.content).toContain("<button");

    expect(mocks.seedFromText).toHaveBeenCalledWith(
      expect.any(String),
      insertedValues.content,
    );
  });

  it("copies Screen metadata from a verified source into the server-created file", async () => {
    mocks.setExistingRows([
      {
        id: "source",
        designId: "design-1",
        filename: "source.html",
        fileType: "html",
      },
    ]);
    mocks.setDesignData({
      screenMetadata: {
        source: { sourceType: "localhost", connectionId: "connection-1" },
      },
      localhostScreens: {
        source: { url: "http://localhost:5173", connectionId: "connection-1" },
      },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "source copy.html",
      content: "<main>Copy</main>",
      fileType: "html",
      duplicateSourceFileId: "source",
    });

    expect(mocks.getDesignData()).toMatchObject({
      screenMetadata: {
        source: { sourceType: "localhost", connectionId: "connection-1" },
        [result.id]: {
          sourceType: "localhost",
          connectionId: "connection-1",
        },
      },
      localhostScreens: {
        source: { url: "http://localhost:5173", connectionId: "connection-1" },
        [result.id]: {
          url: "http://localhost:5173",
          connectionId: "connection-1",
        },
      },
    });
  });

  it("gives a web copy of an email source the design's breakpoints again", async () => {
    mocks.setExistingRows([
      {
        id: "source",
        designId: "design-1",
        filename: "email.html",
        fileType: "html",
      },
    ]);
    mocks.setDesignData({
      screenMetadata: {
        source: {
          width: 600,
          breakpointWidths: [],
          heightMode: "hug",
          frameType: "hubspot-email",
        },
      },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "email copy.html",
      content: "<main>Copy</main>",
      fileType: "html",
      duplicateSourceFileId: "source",
      frameType: "web",
    });

    expect(result.frameType).toBeNull();
    const copied = (
      mocks.getDesignData().screenMetadata as Record<string, unknown>
    )[result.id];
    expect(copied).toMatchObject({ frameType: "web" });
    expect(copied).not.toHaveProperty("breakpointWidths");
  });

  it("keeps a duplicate's copied web type over a leftover marker", async () => {
    mocks.setExistingRows([
      {
        id: "source",
        designId: "design-1",
        filename: "former-email.html",
        fileType: "html",
      },
    ]);
    mocks.setDesignData({
      screenMetadata: { source: { width: 600, frameType: "web" } },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "former-email copy.html",
      content: createHubSpotEmailHtml({ title: "Former email" }),
      fileType: "html",
      duplicateSourceFileId: "source",
    });

    expect(result.frameType).toBeNull();
    expect(
      (mocks.getDesignData().screenMetadata as Record<string, unknown>)[
        result.id
      ],
    ).toMatchObject({ frameType: "web" });
  });

  // oracle-change: a duplicate now carries its source capture, so Build can diff the copy
  it("copies the source's capture onto a duplicate", async () => {
    mocks.setExistingRows([
      {
        id: "source",
        designId: "design-1",
        filename: "a.html",
        fileType: "html",
      },
    ]);
    mocks.setCaptureRows([
      {
        id: "cap-1",
        designId: "design-1",
        frameId: "source",
        html: "<p/>",
        elements: {},
      },
    ]);
    mocks.insertValues.mockClear();

    const result = await action.run({
      designId: "design-1",
      filename: "a copy.html",
      content: "<p>x</p>",
      fileType: "html",
      duplicateSourceFileId: "source",
    });

    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        frameId: result.id,
        html: "<p/>",
      }),
    );
  });

  it("remaps the copied capture onto the duplicate's fresh node ids", async () => {
    mocks.setExistingRows([
      {
        id: "source",
        designId: "design-1",
        filename: "a.html",
        fileType: "html",
        content: '<p data-agent-native-node-id="old1">x</p>',
      },
    ]);
    mocks.setCaptureRows([
      {
        id: "cap-1",
        designId: "design-1",
        frameId: "source",
        html: '<p data-agent-native-node-id="old1">x</p>',
        elements: { old1: { tag: "p" } },
      },
    ]);
    mocks.insertValues.mockClear();

    const result = await action.run({
      designId: "design-1",
      filename: "a copy.html",
      content: '<p data-agent-native-node-id="copy1">x</p>',
      fileType: "html",
      duplicateSourceFileId: "source",
    });

    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        frameId: result.id,
        html: '<p data-agent-native-node-id="copy1">x</p>',
        elements: { copy1: { tag: "p" } },
      }),
    );
  });

  it("rejects a duplicate source from a different design", async () => {
    mocks.setExistingRows([
      {
        id: "source",
        designId: "another-design",
        filename: "source.html",
        fileType: "html",
      },
    ]);

    await expect(
      action.run({
        designId: "design-1",
        filename: "source copy.html",
        content: "<main>Copy</main>",
        fileType: "html",
        duplicateSourceFileId: "source",
      }),
    ).rejects.toMatchObject({
      errorCode: "design_duplicate_source_not_found",
      statusCode: 404,
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("rejects widget screen creation outside the scoped design", async () => {
    const context: ActionRunContext = {
      caller: "mcp-widget-write",
      mcpDirectoryWidgetWrite: {
        appId: "design",
        resourceIds: { designId: "design-1" },
        actionNames: ["create-file"],
      },
    };

    await expect(
      action.run(
        {
          designId: "design-elsewhere",
          filename: "new-screen.html",
          content: "<main>New screen</main>",
          fileType: "html",
        },
        context,
      ),
    ).rejects.toMatchObject({
      errorCode: "mcp_widget_resource_mismatch",
      statusCode: 403,
    });

    expect(mocks.assertAccess).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });

  it("stamps the body of a new blank screen before persistence", async () => {
    await action.run({
      designId: "design-1",
      filename: "screen-1.html",
      content:
        "<!doctype html><html><head><title>Screen 1</title></head>" +
        '<body data-agent-native-layer-name="Screen 1"></body></html>',
      fileType: "html",
    });

    const insertedValues = mocks.insertValues.mock.calls[0]![0] as {
      content: string;
    };
    expect(insertedValues.content).toMatch(
      /<body[^>]*data-agent-native-node-id="[^"]+"/,
    );
  });

  it("binds a valid restore claim to the recreated Screen ID", async () => {
    const content = "<html><body><main>Restored</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-1",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "restored.html",
          fileType: "html",
          createdAt: "2026-07-08T00:00:00.000Z",
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
          screenMetadata: { connectionId: "connection-1" },
        }),
        consumedAt: null,
        restoredFileId: null,
      },
    ]);

    const result = await action.run({
      designId: "design-1",
      filename: "restored.html",
      content,
      fileType: "html",
      restoreClaimId: "restore-claim-1",
    });

    expect(mocks.getRestoreClaimRows()[0]).toMatchObject({
      restoredFileId: result.id,
    });
    expect(mocks.updateChain.set).toHaveBeenCalledWith({
      restoredFileId: result.id,
    });
    expect(mocks.insertValues.mock.calls[0]![0]).toMatchObject({
      id: result.id,
      filename: "restored.html",
      createdAt: "2026-07-08T00:00:00.000Z",
    });
    expect(result.createdAt).toBe("2026-07-08T00:00:00.000Z");

    const inserted = {
      ...(mocks.insertValues.mock.calls[0]![0] as Record<string, unknown>),
      content: "<html><body><main>Edited after restore</main></body></html>",
    };
    mocks.setExistingRows([inserted]);
    mocks.mutateDesignData.mockClear();
    const retry = await action.run({
      designId: "design-1",
      filename: "restored.html",
      content,
      fileType: "html",
      restoreClaimId: "restore-claim-1",
    });
    expect(retry.id).toBe(result.id);
    expect(mocks.insertValues).toHaveBeenCalledTimes(1);
    expect(mocks.seedFromText).toHaveBeenLastCalledWith(
      result.id,
      inserted.content,
    );
    expect(mocks.mutateDesignData).not.toHaveBeenCalled();
  });

  it("recreates a missing bound Screen with its original ID", async () => {
    const content = "<html><body><main>Restored</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-1",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "restored.html",
          fileType: "html",
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
          screenMetadata: { connectionId: "connection-1" },
        }),
        consumedAt: null,
        restoredFileId: "restored-file-1",
      },
    ]);

    const result = await action.run({
      designId: "design-1",
      filename: "restored.html",
      content,
      fileType: "html",
      restoreClaimId: "restore-claim-1",
    });

    expect(result.id).toBe("restored-file-1");
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "restored-file-1",
        filename: "restored.html",
      }),
    );
    expect(result.createdAt).toEqual(expect.any(String));
    expect(Number.isFinite(Date.parse(result.createdAt!))).toBe(true);
    expect(mocks.getRestoreClaimRows()[0]?.restoredFileId).toBe(
      "restored-file-1",
    );
  });

  it("restores an ordinary Screen creation timestamp without connection metadata", async () => {
    const content = "<html><body><main>Ordinary Screen</main></body></html>";
    const createdAt = "2026-07-08T00:00:00.000Z";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-ordinary",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "ordinary.html",
          fileType: "html",
          createdAt,
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
        }),
        consumedAt: null,
        restoredFileId: null,
      },
    ]);

    const result = await action.run({
      designId: "design-1",
      filename: "ordinary.html",
      content,
      fileType: "html",
      restoreClaimId: "restore-claim-ordinary",
    });

    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt }),
    );
    expect(result.createdAt).toBe(createdAt);
  });

  it("restores an ordinary Screen with its known null creation time", async () => {
    const content = "<html><body><main>Ordinary Screen</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-ordinary-null",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "ordinary-null.html",
          fileType: "html",
          createdAt: null,
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
        }),
        consumedAt: null,
        restoredFileId: null,
      },
    ]);

    const result = await action.run({
      designId: "design-1",
      filename: "ordinary-null.html",
      content,
      fileType: "html",
      restoreClaimId: "restore-claim-ordinary-null",
    });

    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt: null }),
    );
    expect(result.createdAt).toBeNull();
  });

  it("restores a connected Screen with its known null creation time", async () => {
    const content = "<html><body><main>Connected Screen</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-connected-null",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "connected-null.html",
          fileType: "html",
          createdAt: null,
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
          screenMetadata: { connectionId: "connection-1" },
        }),
        consumedAt: null,
        restoredFileId: null,
      },
    ]);

    const result = await action.run({
      designId: "design-1",
      filename: "connected-null.html",
      content,
      fileType: "html",
      restoreClaimId: "restore-claim-connected-null",
    });

    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ createdAt: null }),
    );
    expect(result.createdAt).toBeNull();
  });

  it("preserves null on an idempotent restore of an existing Screen", async () => {
    const content = "<html><body><main>Restored</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-null-bound",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "restored-null.html",
          fileType: "html",
          createdAt: null,
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
        }),
        consumedAt: null,
        restoredFileId: "restored-null-file",
      },
    ]);
    mocks.setExistingRows([
      {
        id: "restored-null-file",
        designId: "design-1",
        filename: "restored-null.html",
        fileType: "html",
        content,
        createdAt: null,
      },
    ]);

    const result = await action.run({
      designId: "design-1",
      filename: "restored-null.html",
      content,
      fileType: "html",
      restoreClaimId: "restore-claim-null-bound",
    });

    expect(result.id).toBe("restored-null-file");
    expect(result.createdAt).toBeNull();
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("rejects an invalid present timestamp even with connection metadata", async () => {
    const content = "<html><body><main>Connected Screen</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-invalid-date",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "invalid-date.html",
          fileType: "html",
          createdAt: "",
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
          screenMetadata: { connectionId: "connection-1" },
        }),
        consumedAt: null,
        restoredFileId: null,
      },
    ]);

    await expect(
      action.run({
        designId: "design-1",
        filename: "invalid-date.html",
        content,
        fileType: "html",
        restoreClaimId: "restore-claim-invalid-date",
      }),
    ).rejects.toMatchObject({
      errorCode: "screen_restore_claim_invalid",
      statusCode: 403,
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("rejects recreating a missing bound Screen when the claim is consumed", async () => {
    const content = "<html><body><main>Restored</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-1",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "restored.html",
          fileType: "html",
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(content, "html"),
            "html",
          ),
          screenMetadata: { connectionId: "connection-1" },
        }),
        consumedAt: "2026-10-08T00:00:00.000Z",
        restoredFileId: "restored-file-1",
      },
    ]);

    await expect(
      action.run({
        designId: "design-1",
        filename: "restored.html",
        content,
        fileType: "html",
        restoreClaimId: "restore-claim-1",
      }),
    ).rejects.toMatchObject({
      errorCode: "screen_restore_claim_invalid",
      statusCode: 403,
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("rejects a restore claim when the recreated content differs", async () => {
    const originalContent = "<html><body><main>Restored</main></body></html>";
    mocks.setRestoreClaimRows([
      {
        id: "restore-claim-1",
        designId: "design-1",
        snapshot: JSON.stringify({
          filename: "restored.html",
          fileType: "html",
          contentHashes: screenRestoreContentHashes(
            annotateScreenHtmlForPersist(originalContent, "html"),
            "html",
          ),
          screenMetadata: { connectionId: "connection-1" },
        }),
        consumedAt: null,
        restoredFileId: "restored-file-1",
      },
    ]);

    await expect(
      action.run({
        designId: "design-1",
        filename: "restored.html",
        content: "<html><body><main>Different</main></body></html>",
        fileType: "html",
        restoreClaimId: "restore-claim-1",
      }),
    ).rejects.toMatchObject({
      errorCode: "screen_restore_claim_invalid",
      statusCode: 403,
    });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  it("keeps optimistic created-screen bytes aligned with the persisted source projection", async () => {
    const rawContent = "<main><button>Buy</button></main>";
    const result = await action.run({
      designId: "design-1",
      filename: "index.html",
      content: rawContent,
      fileType: "html",
    });
    const persisted = mocks.insertValues.mock.calls[0]![0] as {
      content: string;
    };
    const queryClient = new QueryClient();
    const queryKey = [
      "action",
      "get-design",
      { id: "design-1", includeFileContent: false },
    ] as const;
    queryClient.setQueryData(queryKey, {
      files: [] as Array<Record<string, unknown>>,
    });
    const historyFilesRef: { current: Array<{ id: string; content: string }> } =
      { current: [] };
    const sourceLoader = { prime: vi.fn() };
    const insertOptimistically = loadOptimisticCreatedFileInsertion(
      queryClient,
      historyFilesRef,
      sourceLoader,
    );

    try {
      insertOptimistically({
        fileId: result.id,
        filename: "index.html",
        fileType: "html",
        content: rawContent,
        result,
      });
      const optimistic = queryClient
        .getQueryData<{ files: Array<Record<string, unknown>> }>(queryKey)
        ?.files.find((file) => file.id === result.id);
      expect(optimistic).not.toHaveProperty("content");
      expect(
        historyFilesRef.current.find((file) => file.id === result.id)?.content,
      ).toBe(persisted.content);
      expect(sourceLoader.prime).toHaveBeenCalledWith(
        result.id,
        expect.objectContaining({ content: persisted.content }),
      );
      expect(mocks.seedFromText).toHaveBeenCalledWith(
        result.id,
        persisted.content,
      );

      const preparedForSourceIdentity = ensureCodeLayerNodeIdsInHtml(
        String(
          historyFilesRef.current.find((file) => file.id === result.id)
            ?.content,
        ),
        { source: { kind: "design-file", fileId: result.id } },
      );
      expect(preparedForSourceIdentity).toEqual({
        content: persisted.content,
        changed: false,
        stamped: 0,
      });
    } finally {
      queryClient.clear();
    }
  });

  it("cancels a pre-create get-design read before inserting the created file", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "index.html",
      content: "<main><button>Buy</button></main>",
      fileType: "html",
    });
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false, gcTime: Infinity, staleTime: 0 },
      },
    });
    const queryKey = [
      "action",
      "get-design",
      { id: "design-1", includeFileContent: false },
    ] as const;
    const staleResult = {
      id: "design-1",
      files: [{ id: "old-file", filename: "index.html", content: "old" }],
    };
    queryClient.setQueryData(queryKey, staleResult);

    let resolveStarted!: () => void;
    const started = new Promise<void>((resolve) => {
      resolveStarted = resolve;
    });
    let resolveRead!: (value: typeof staleResult) => void;
    let requestSignal: AbortSignal | undefined;
    const oldRead = queryClient
      .fetchQuery({
        queryKey,
        staleTime: 0,
        queryFn: ({ signal }) => {
          requestSignal = signal;
          resolveStarted();
          return new Promise<typeof staleResult>((resolve) => {
            resolveRead = resolve;
          });
        },
      })
      .catch((error: unknown) => error);

    try {
      await started;
      const insertOptimistically =
        loadOptimisticCreatedFileInsertion(queryClient);
      insertOptimistically({
        fileId: result.id,
        filename: "index.html",
        fileType: "html",
        content: "<main><button>Buy</button></main>",
        result,
      });

      const immediatelyAfterInsert =
        queryClient
          .getQueryData<{ files: Array<{ id: string }> }>(queryKey)
          ?.files.map((file) => file.id) ?? [];
      const fetchStatusAfterInsert =
        queryClient.getQueryState(queryKey)?.fetchStatus;
      const requestAbortedAfterInsert = requestSignal?.aborted;

      resolveRead(staleResult);
      await oldRead;
      expect(immediatelyAfterInsert).toEqual(["old-file", result.id]);
      expect(
        queryClient
          .getQueryData<{ files: Array<{ id: string }> }>(queryKey)
          ?.files.map((file) => file.id),
      ).toEqual(["old-file", result.id]);
      expect(fetchStatusAfterInsert).toBe("idle");
      expect(requestAbortedAfterInsert).toBe(true);
    } finally {
      resolveRead(staleResult);
      await oldRead;
      queryClient.clear();
    }
  });

  it("is idempotent: does not double-stamp elements that already have a clean id", async () => {
    const alreadyAnnotated =
      '<main data-agent-native-node-id="an-existing"><button>Buy</button></main>';

    await action.run({
      designId: "design-1",
      filename: "index.html",
      content: alreadyAnnotated,
      fileType: "html",
    });

    const insertedValues = mocks.insertValues.mock.calls[0]![0] as {
      content: string;
    };
    expect(insertedValues.content).toContain(
      'data-agent-native-node-id="an-existing"',
    );
    expect(
      insertedValues.content.match(/data-agent-native-node-id="an-existing"/g),
    ).toHaveLength(1);
  });

  it("does not annotate non-HTML file types", async () => {
    const cssContent = ".btn { color: red; }";

    await action.run({
      designId: "design-1",
      filename: "styles.css",
      content: cssContent,
      fileType: "css",
    });

    const insertedValues = mocks.insertValues.mock.calls[0]![0] as {
      content: string;
    };
    expect(insertedValues.content).toBe(cssContent);
  });

  it("skips head/script/style/template content when annotating a full document", async () => {
    const fullDoc =
      "<!doctype html><html><head><style>.x{color:red}</style>" +
      "<script>const a = 1;</script></head><body><main><section>Hi</section></main></body></html>";

    await action.run({
      designId: "design-1",
      filename: "index.html",
      content: fullDoc,
      fileType: "html",
    });

    const insertedValues = mocks.insertValues.mock.calls[0]![0] as {
      content: string;
    };
    expect(insertedValues.content).toContain(
      "<section data-agent-native-node-id=",
    );
    expect(
      insertedValues.content.match(/<style>[\s\S]*?<\/style>/)?.[0],
    ).not.toContain("data-agent-native-node-id");
    expect(
      insertedValues.content.match(/<script>[\s\S]*?<\/script>/)?.[0],
    ).not.toContain("data-agent-native-node-id");
  });
});

describe("create-file: canvas placement and landing URL", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.setExistingRows([]);
    mocks.setDesignData({});
    mocks.assertAccess.mockResolvedValue(undefined);
    mocks.mutateDesignData.mockImplementation(
      async (options: {
        mutate: (
          current: Record<string, unknown>,
          context: { updatedAt: string },
        ) => Record<string, unknown>;
        isApplied: (current: Record<string, unknown>) => boolean;
      }) => {
        const updatedAt = "2026-09-04T00:00:00.000Z";
        const next = options.mutate(mocks.getDesignData(), { updatedAt });
        mocks.setDesignData(next);
        expect(options.isApplied(next)).toBe(true);
        return { data: next, updatedAt };
      },
    );
  });

  it("persists a semantic HubSpot email at email width and preserves the starter tokens", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "welcome-email.html",
      content: createHubSpotEmailHtml({ title: "Welcome" }),
      fileType: "html",
    });
    expect(result.frameType).toBe("hubspot-email");
    expect(mocks.getDesignData().canvasFrames).toMatchObject({
      [result.id]: { width: 600, height: 800 },
    });
    expect(mocks.insertValues.mock.calls[0]![0].content).toContain(
      "{{ unsubscribe_link }}",
    );
  });

  it("stores the email frame type passed as frameType on HTML without a marker", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "promo-email.html",
      content:
        '<!doctype html><html><head></head><body><table role="presentation"><tr><td>Sale</td></tr></table></body></html>',
      fileType: "html",
      frameType: "hubspot-email",
    });
    expect(result.frameType).toBe("hubspot-email");
    expect(mocks.getDesignData()).toMatchObject({
      canvasFrames: { [result.id]: { width: 600, height: 800 } },
      screenMetadata: {
        [result.id]: {
          width: 600,
          breakpointWidths: [],
          frameType: "hubspot-email",
        },
      },
    });
  });

  it("backfills the frame type of legacy HTML that carries the email marker", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "legacy-email.html",
      content: createHubSpotEmailHtml({ title: "Legacy" }),
      fileType: "html",
    });
    expect(mocks.getDesignData().screenMetadata).toMatchObject({
      [result.id]: { frameType: "hubspot-email" },
    });
  });

  it("keeps the frame type of a created screen when its placement fails", async () => {
    mocks.mutateDesignData.mockRejectedValueOnce(new Error("placement failed"));

    await expect(
      action.run({
        designId: "design-1",
        filename: "promo-email.html",
        content: "<main>Sale</main>",
        fileType: "html",
        frameType: "hubspot-email",
      }),
    ).rejects.toThrow("placement failed");
    expect(
      Object.values(
        mocks.getDesignData().screenMetadata as Record<string, unknown>,
      ),
    ).toEqual([
      {
        frameType: "hubspot-email",
        width: 600,
        breakpointWidths: [],
        heightMode: "hug",
        heightPinned: false,
      },
    ]);
  });

  it("keeps a copy ordinary when frameType is web despite a legacy marker", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "former-email.html",
      content: createHubSpotEmailHtml({ title: "Former email" }),
      fileType: "html",
      frameType: "web",
    });
    expect(result.frameType).toBeNull();
    expect(mocks.getDesignData()).toMatchObject({
      canvasFrames: { [result.id]: { width: 1440 } },
      screenMetadata: { [result.id]: { frameType: "web" } },
    });
  });

  it("leaves an ordinary screen without a stored frame type", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "landing.html",
      content: "<main>Landing</main>",
      fileType: "html",
    });
    expect(result.frameType).toBeNull();
    expect(mocks.getDesignData().screenMetadata).toBeUndefined();
  });

  it("rejects an email frame type on a file that is not HTML", async () => {
    await expect(
      action.run({
        designId: "design-1",
        filename: "email.jsx",
        content: "export default function Email() { return null; }",
        fileType: "jsx",
        frameType: "hubspot-email",
      }),
    ).rejects.toMatchObject({ errorCode: "hubspot_email_html_required" });
    expect(mocks.insertValues).not.toHaveBeenCalled();
  });

  // oracle-change: create-file no longer accepts frameType, so there is no requested-email marker check to reject.
  it("gives a new renderable screen a default desktop placement and an overview landing URL", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "index.html",
      content: "<main>Todo app</main>",
      fileType: "html",
    });

    expect(mocks.mutateDesignData).toHaveBeenCalledTimes(1);
    const canvasFrames = mocks.getDesignData().canvasFrames as Record<
      string,
      { x: number; y: number; width: number; height: number }
    >;
    expect(canvasFrames[result.id]).toEqual({
      x: 0,
      y: 0,
      width: 1440,
      height: 1024,
    });
    expect(result.urlPath).toBe(
      `/design/design-1?editorView=overview&screen=${result.id}`,
    );
  });

  it.each([
    ["html", "<main>Todo app</main>"],
    ["jsx", "export default function Screen() { return <main />; }"],
  ] as const)(
    "tracks a renderable %s file as a session-correlated Design output",
    async (fileType, content) => {
      const context = {
        caller: "tool",
        userEmail: "owner@example.test",
      } as const;
      const result = await action.run(
        {
          designId: "design-1",
          filename: "index.html",
          content,
          fileType,
        },
        context,
      );

      expect(result.renderable).toBe(true);
      expect(mocks.track).toHaveBeenCalledTimes(1);
      expect(mocks.track).toHaveBeenCalledWith(
        "design_output_created",
        {
          app_name: "design",
          template_name: "design",
          output_id: "design-1",
          output_type: "design",
          file_type: fileType,
          source: "create_file_action",
          caller: "tool",
        },
        context,
      );
      const properties = mocks.track.mock.calls[0]![1] as Record<
        string,
        unknown
      >;
      expect(properties).not.toHaveProperty("filename");
      expect(properties).not.toHaveProperty("content");
    },
  );

  it("places a second created screen in the next free row, clear of the first", async () => {
    mocks.setDesignData({
      canvasFrames: { existing: { x: 0, y: 0, width: 1440, height: 1024 } },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "second.html",
      content: "<main>Second screen</main>",
      fileType: "html",
    });

    const canvasFrames = mocks.getDesignData().canvasFrames as Record<
      string,
      { x: number; y: number; width: number; height: number }
    >;
    expect(canvasFrames[result.id]).toEqual({
      x: 0,
      y: 1024 + 96,
      width: 1440,
      height: 1024,
    });
  });

  it("clears the measured height of an existing responsive preview", async () => {
    mocks.setExistingRows([
      {
        id: "existing",
        designId: "design-1",
        filename: "existing.html",
        fileType: "html",
      },
    ]);
    mocks.setDesignData({
      breakpointSet: {
        id: "responsive",
        breakpoints: [{ id: "mobile", widthPx: 390 }],
      },
      screenMetadata: {
        existing: {
          width: 1440,
          height: 900,
          breakpointHeights: { "390": 2200 },
        },
      },
      canvasFrames: {
        existing: { x: 0, y: 0, width: 1440, height: 900 },
      },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "second.html",
      content: "<main>Second screen</main>",
      fileType: "html",
    });

    const canvasFrames = mocks.getDesignData().canvasFrames as Record<
      string,
      { y: number }
    >;
    expect(canvasFrames[result.id]?.y).toBe(2200 + 96);
  });

  it("does not expand the board file into responsive previews", async () => {
    mocks.setExistingRows([
      {
        id: "board",
        designId: "design-1",
        filename: "__board__.html",
        fileType: "html",
      },
    ]);
    mocks.setDesignData({
      breakpointSet: {
        id: "responsive",
        breakpoints: [{ id: "mobile", widthPx: 390 }],
      },
      canvasFrames: {
        board: { x: 0, y: 1000, width: 1440, height: 100, rotation: 90 },
      },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "next.html",
      content: "<main>Next screen</main>",
      fileType: "html",
    });

    const canvasFrames = mocks.getDesignData().canvasFrames as Record<
      string,
      { y: number }
    >;
    expect(canvasFrames[result.id]?.y).toBe(1770 + 96);
  });

  it("does not reserve responsive space for JSX support files", async () => {
    mocks.setExistingRows([
      {
        id: "support",
        designId: "design-1",
        filename: "support.jsx",
        fileType: "jsx",
      },
    ]);
    mocks.setDesignData({
      breakpointSet: {
        id: "responsive",
        breakpoints: [{ id: "mobile", widthPx: 390 }],
      },
      canvasFrames: {
        support: { x: 0, y: 0, width: 1440, height: 100 },
      },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "next.html",
      content: "<main>Next screen</main>",
      fileType: "html",
    });

    const canvasFrames = mocks.getDesignData().canvasFrames as Record<
      string,
      { y: number }
    >;
    expect(canvasFrames[result.id]?.y).toBe(100 + 96);
  });

  it("uses responsive bounds for existing screens without metadata", async () => {
    mocks.setExistingRows([
      {
        id: "screen",
        designId: "design-1",
        filename: "index.html",
        fileType: "html",
      },
    ]);
    mocks.setDesignData({
      breakpointSet: {
        id: "responsive",
        breakpoints: [{ id: "mobile", widthPx: 390 }],
      },
      canvasFrames: {
        screen: { x: 0, y: 1000, width: 1440, height: 100, rotation: 90 },
      },
    });

    const result = await action.run({
      designId: "design-1",
      filename: "next.html",
      content: "<main>Next screen</main>",
      fileType: "html",
    });

    const canvasFrames = mocks.getDesignData().canvasFrames as Record<
      string,
      { y: number }
    >;
    expect(canvasFrames[result.id]?.y).toBeGreaterThan(1770 + 96);
  });

  it("does not place or focus a non-renderable file", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "styles.css",
      content: ".btn { color: red; }",
      fileType: "css",
    });

    expect(mocks.mutateDesignData).not.toHaveBeenCalled();
    expect(result.renderable).toBe(false);
    expect(result.urlPath).toBeNull();
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it("does not track a non-renderable asset", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "logo.png",
      content: "opaque asset bytes",
      fileType: "asset",
    });

    expect(result.renderable).toBe(false);
    expect(mocks.seedFromText).toHaveBeenCalledWith(
      result.id,
      "opaque asset bytes",
    );
    expect(mocks.track).not.toHaveBeenCalled();
  });

  it("stores the requested frame type of an empty screen it does not place", async () => {
    mocks.assertAccess.mockImplementation(async () => ({
      role: "editor",
      resource: { data: JSON.stringify(mocks.getDesignData()) },
    }));

    const result = await action.run({
      designId: "design-1",
      filename: "email.html",
      content: "   ",
      fileType: "html",
      frameType: "hubspot-email",
    });

    expect(result.renderable).toBe(false);
    expect(result.frameType).toBe("hubspot-email");
    expect(mocks.getDesignData()).toEqual({
      screenMetadata: {
        [result.id]: {
          frameType: "hubspot-email",
          width: 600,
          breakpointWidths: [],
          heightMode: "hug",
          heightPinned: false,
        },
      },
    });
  });

  it("does not place or focus renderable content that is empty", async () => {
    const result = await action.run({
      designId: "design-1",
      filename: "index.html",
      content: "   ",
      fileType: "html",
    });

    expect(mocks.mutateDesignData).not.toHaveBeenCalled();
    expect(result.renderable).toBe(false);
    expect(result.urlPath).toBeNull();
    expect(mocks.track).not.toHaveBeenCalled();
  });
});
