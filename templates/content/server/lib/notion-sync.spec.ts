import crypto from "node:crypto";

import { runActionCleanup } from "@agent-native/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { canonicalizeNotionNfm } from "../../shared/nfm.js";
import type { StoredComment } from "./document-comment-store.test-fixture.js";
import { createAndLinkNotionPage } from "./notion-sync.js";

/** A baseline as main hashed it: no prefix, over its own canonical form. */
function legacyHashForTest(canonical: string): string {
  return crypto.createHash("sha256").update(canonical).digest("hex");
}

function hashContentForTest(content: string | null | undefined): string {
  return `v3:${legacyHashForTest(canonicalizeNotionNfm(content ?? ""))}`;
}

/** A v2 baseline, from before text between backticks was literal. */
function v2HashForTest(canonical: string): string {
  return `v2:${legacyHashForTest(canonical)}`;
}

const testState = vi.hoisted(() => ({
  document: {
    id: "doc-1",
    ownerEmail: "alice@example.com",
    title: "Local title",
    content: "Local body",
    icon: null as string | null,
    updatedAt: "2026-06-01T10:00:00.000Z",
  },
  link: null as any,
  comments: [] as StoredComment[],
  versions: [] as Array<Record<string, unknown>>,
}));

const liveCopyPages = vi.hoisted(() => new Set<string>());

const notionMocks = vi.hoisted(() => {
  class MockNotionApiError extends Error {
    status: number;
    code: string | null;
    body: any;
    constructor(
      message: string,
      status: number,
      code: string | null = null,
      body: any = null,
    ) {
      super(message);
      this.name = "NotionApiError";
      this.status = status;
      this.code = code;
      this.body = body;
    }
  }

  const getNotionConnectionForOwner = vi.fn();

  return {
    createNotionPageWithMarkdown: vi.fn(),
    fetchNotionPage: vi.fn(),
    getNotionConnectionForOwner,
    requireNotionConnectionForOwner: vi.fn(
      async (owner: string, intent: string) => {
        const connection = await getNotionConnectionForOwner(owner);
        if (!connection) {
          throw new Error(`Connect your Notion account before ${intent}.`);
        }
        return connection;
      },
    ),
    normalizeNotionPageId: vi.fn((input: string) => input),
    notionFetch: vi.fn(),
    readNotionPageAsDocument: vi.fn(),
    pushDocumentToNotionPage: vi.fn(),
    NotionApiError: MockNotionApiError,
  };
});

type EqCondition = { __eq: string; value: unknown };
type IsNullCondition = { __isNull: string };
type LtCondition = { __lt: string; value: unknown };
type Condition = EqCondition | IsNullCondition | LtCondition;
type AndCondition = { __and: WhereClause[] };
type OrCondition = { __or: WhereClause[] };
type WhereClause = Condition | AndCondition | OrCondition;

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>();
  return {
    ...actual,
    and: (...conditions: WhereClause[]): AndCondition => ({
      __and: conditions,
    }),
    or: (...conditions: WhereClause[]): OrCondition => ({ __or: conditions }),
    eq: (column: string, value: unknown): EqCondition => ({
      __eq: column,
      value,
    }),
    isNull: (column: string): IsNullCondition => ({ __isNull: column }),
    lt: (column: string, value: unknown): LtCondition => ({
      __lt: column,
      value,
    }),
  };
});

vi.mock("@agent-native/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@agent-native/core")>();
  return { ...actual, runActionCleanup: vi.fn(actual.runActionCleanup) };
});

vi.mock("@agent-native/core/collab", () => ({
  deleteCollabState: vi.fn(),
  releaseDoc: vi.fn(),
}));

vi.mock("../db/index.js", async () => {
  const { getTableName } = await import("drizzle-orm");
  const schema = {
    documents: {
      id: "documents.id",
      parentId: "documents.parentId",
      ownerEmail: "documents.ownerEmail",
      updatedAt: "documents.updatedAt",
    },
    documentSyncLinks: {
      documentId: "documentSyncLinks.documentId",
      ownerEmail: "documentSyncLinks.ownerEmail",
      remotePageId: "documentSyncLinks.remotePageId",
      updatedAt: "documentSyncLinks.updatedAt",
      syncClaimedAt: "documentSyncLinks.syncClaimedAt",
    },
    documentVersions: {
      id: "documentVersions.id",
      documentId: "documentVersions.documentId",
      ownerEmail: "documentVersions.ownerEmail",
      title: "documentVersions.title",
      content: "documentVersions.content",
      createdAt: "documentVersions.createdAt",
    },
  };

  function fieldName(column: string): string {
    return String(column).split(".").pop() as string;
  }

  function matches(row: Record<string, unknown>, where: unknown): boolean {
    if (!where || typeof where !== "object") return true;
    const clause = where as Partial<
      AndCondition & OrCondition & EqCondition & IsNullCondition & LtCondition
    >;
    if (clause.__and) {
      return clause.__and.every((c) => matches(row, c));
    }
    if (clause.__or) {
      return clause.__or.some((c) => matches(row, c));
    }
    if (clause.__isNull !== undefined) {
      return row[fieldName(clause.__isNull)] == null;
    }
    if (clause.__lt !== undefined) {
      const value = row[fieldName(clause.__lt)] as string | number | null;
      const bound = (clause as LtCondition).value as string | number;
      return value != null && value < bound;
    }
    if (clause.__eq !== undefined) {
      return row[fieldName(clause.__eq)] === (clause as EqCondition).value;
    }
    return true;
  }

  const db: any = {
    select: () => ({
      from: (table: unknown) => ({
        where: (where: unknown) => {
          const rows = async () => {
            // The body-write lock reads the page through the real table, from
            // a schema module `vi.resetModules()` may have loaded again.
            if (
              table === schema.documents ||
              getTableName(table as never) === "documents"
            )
              return matches(testState.document, where)
                ? [testState.document]
                : [];
            if (table === schema.documentSyncLinks) {
              return testState.link ? [testState.link] : [];
            }
            return [];
          };
          return {
            then: (...args: Parameters<Promise<unknown>["then"]>) =>
              rows().then(...args),
            orderBy: () => ({ for: rows }),
          };
        },
      }),
    }),
    insert: (table: unknown) => ({
      values: (row: Record<string, unknown>) => {
        if (table === schema.documentVersions) {
          testState.versions.push(row);
          return Promise.resolve();
        }
        return {
          onConflictDoUpdate: async ({
            set,
          }: {
            set: Record<string, unknown>;
          }) => {
            if (table === schema.documentSyncLinks) {
              testState.link = { ...row, ...set };
            }
          },
        };
      },
    }),
    update: (table: unknown) => ({
      set: (updates: Record<string, unknown>) => ({
        where: (where: unknown) => {
          const apply = async () => {
            if (table === schema.documents) {
              if (!matches(testState.document, where)) return [];
              testState.document = { ...testState.document, ...updates };
              return [{ id: testState.document.id }];
            }
            if (table === schema.documentSyncLinks) {
              if (!testState.link || !matches(testState.link, where)) {
                return [];
              }
              testState.link = { ...testState.link, ...updates };
              return [{ documentId: testState.link.documentId }];
            }
            return [];
          };
          return {
            then: (...args: Parameters<Promise<unknown>["then"]>) =>
              apply().then(...args),
            returning: async (_shape?: unknown) => apply(),
          };
        },
      }),
    }),
    delete: (table: unknown) => ({
      where: (where: unknown) => {
        const apply = async () => {
          if (
            table === schema.documentSyncLinks &&
            testState.link &&
            matches(testState.link, where)
          ) {
            testState.link = null;
          }
          return [];
        };
        return {
          then: (...args: Parameters<Promise<unknown>["then"]>) =>
            apply().then(...args),
          returning: async (_shape?: unknown) => apply(),
        };
      },
    }),
    transaction: async (run: (tx: unknown) => Promise<unknown>) => run(db),
  };

  return { getDb: () => db, schema };
});

vi.mock("./documents.js", () => ({
  getCurrentOwnerEmail: () => "alice@example.com",
}));

vi.mock("./notion.js", () => notionMocks);

vi.mock("./document-comment-store.js", async () => {
  const { commentStoreInMemory } =
    await import("./document-comment-store.test-fixture.js");
  return commentStoreInMemory({
    rows: () => testState.comments,
    remove: (ids) => {
      testState.comments = testState.comments.filter(
        ({ id }) => !ids.includes(String(id)),
      );
    },
  });
});

vi.mock("./live-body-writer.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./live-body-writer.js")>()),
  isLiveBodyWriterPage: async (documentId: string) =>
    liveCopyPages.has(documentId),
  liveBodyWriterGatesForRows: async (rows: Array<{ id: string }>) =>
    rows.map((row) =>
      liveCopyPages.has(row.id)
        ? { writePath: "live_copy" }
        : { writePath: "legacy", reason: "not_switched" },
    ),
}));

describe("createAndLinkNotionPage", () => {
  beforeEach(() => {
    testState.document = {
      id: "doc-1",
      ownerEmail: "alice@example.com",
      title: "Local title",
      content: "Local body",
      icon: null,
      updatedAt: "2026-06-01T10:00:00.000Z",
    };
    testState.link = null;
    vi.clearAllMocks();

    notionMocks.getNotionConnectionForOwner.mockResolvedValue({
      accessToken: "notion-token",
    });
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "parent-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.createNotionPageWithMarkdown.mockResolvedValue({
      id: "new-page",
      url: "https://notion.so/new-page",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "new-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:31:00.000Z",
      warnings: [],
    });
  });

  it("establishes a pulled baseline after creating the remote page", async () => {
    const status = await createAndLinkNotionPage(
      "alice@example.com",
      "doc-1",
      "parent-page",
    );

    expect(notionMocks.createNotionPageWithMarkdown).toHaveBeenCalledWith({
      accessToken: "notion-token",
      parentPageId: "parent-page",
      title: "Local title",
      content: "Local body",
      icon: null,
    });
    expect(notionMocks.readNotionPageAsDocument).toHaveBeenCalledWith(
      "notion-token",
      "new-page",
    );
    expect(testState.link?.lastPulledRemoteUpdatedAt).toBe(
      "2026-06-01T10:31:00.000Z",
    );
    expect(testState.link?.lastKnownRemoteUpdatedAt).toBe(
      "2026-06-01T10:31:00.000Z",
    );
    expect(status.remoteChanged).toBe(false);
  });

  it("does not create a second Notion page when the document is already linked", async () => {
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "existing-page",
      state: "linked",
      lastSyncedContentHash: hashContentForTest("Local body"),
    };
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "existing-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:31:00.000Z",
      warnings: [],
    });

    const { createAndLinkNotionPage } = await import("./notion-sync.js");

    await createAndLinkNotionPage("alice@example.com", "doc-1", "parent-page");

    expect(notionMocks.createNotionPageWithMarkdown).not.toHaveBeenCalled();
    expect(testState.link?.remotePageId).toBe("existing-page");
  });

  it("still returns a linked status when the initial pull fails after page creation", async () => {
    notionMocks.readNotionPageAsDocument.mockRejectedValue(
      new Error("Network blip"),
    );

    const { createAndLinkNotionPage } = await import("./notion-sync.js");

    const status = await createAndLinkNotionPage(
      "alice@example.com",
      "doc-1",
      "parent-page",
    );

    expect(notionMocks.createNotionPageWithMarkdown).toHaveBeenCalledTimes(1);
    expect(status.pageId).toBe("new-page");

    await createAndLinkNotionPage("alice@example.com", "doc-1", "parent-page");
    expect(notionMocks.createNotionPageWithMarkdown).toHaveBeenCalledTimes(1);
  });
});

describe("unlinkDocumentFromNotion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "notion-page",
      state: "linked",
    };
    testState.comments = [
      {
        id: "c-local",
        documentId: "doc-1",
        ownerEmail: "alice@example.com",
        authorEmail: "alice@example.com",
        notionCommentId: "notion-comment-1",
        content: "A local comment already pushed to Notion",
      },
      {
        id: "c-notion",
        documentId: "doc-1",
        ownerEmail: "alice@example.com",
        authorEmail: "notion@sync",
        notionCommentId: "notion-comment-2",
        content: "A comment pulled from Notion",
      },
    ];
  });

  it("clears notionCommentId on local comments and removes Notion-origin comments", async () => {
    const { unlinkDocumentFromNotion } = await import("./notion-sync.js");

    await unlinkDocumentFromNotion("alice@example.com", "doc-1");

    expect(testState.link).toBeNull();
    expect(testState.comments.find((c) => c.id === "c-notion")).toBeUndefined();
    const local = testState.comments.find((c) => c.id === "c-local");
    expect(local).toBeDefined();
    expect(local?.notionCommentId).toBeNull();
  });
});

describe("getDocumentSyncStatus", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    testState.document = {
      id: "doc-1",
      ownerEmail: "alice@example.com",
      title: "Local title",
      content: "Local body",
      icon: null,
      updatedAt: "2026-06-01T10:00:00.000Z",
    };
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "notion-page",
      state: "linked",
      lastSyncedAt: "2026-06-01T09:00:00.000Z",
      lastPulledRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastPushedLocalUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastKnownRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local body"),
      hasConflict: false,
      warningsJson: "[]",
    };
    testState.versions = [];
    notionMocks.getNotionConnectionForOwner.mockResolvedValue({
      accessToken: "notion-token",
    });
  });

  it("reports connected: false on a 401 (revoked integration) instead of connected-with-error", async () => {
    const { getDocumentSyncStatus } = await import("./notion-sync.js");

    notionMocks.fetchNotionPage.mockRejectedValue(
      new notionMocks.NotionApiError("Unauthorized", 401, "unauthorized"),
    );

    const status = await getDocumentSyncStatus("alice@example.com", "doc-1");

    expect(status.connected).toBe(false);
    expect(testState.link?.lastError).toContain("Unauthorized");
  });

  it("keeps connected: true on a transient error (e.g. 500)", async () => {
    const { getDocumentSyncStatus } = await import("./notion-sync.js");

    notionMocks.fetchNotionPage.mockRejectedValue(
      new notionMocks.NotionApiError("Server error", 500, null),
    );

    const status = await getDocumentSyncStatus("alice@example.com", "doc-1");

    expect(status.connected).toBe(true);
  });
});

describe("pullDocumentFromNotion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    testState.document = {
      id: "doc-1",
      ownerEmail: "alice@example.com",
      title: "Local title",
      content: "Local body",
      icon: null,
      updatedAt: "2026-06-01T10:00:00.000Z",
    };
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "notion-page",
      state: "linked",
      lastSyncedAt: "2026-06-01T09:00:00.000Z",
      lastPulledRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastPushedLocalUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastKnownRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local body"),
      hasConflict: false,
      warningsJson: "[]",
    };
    testState.versions = [];

    notionMocks.getNotionConnectionForOwner.mockResolvedValue({
      accessToken: "notion-token",
    });
  });

  it("does not overwrite a local save that races the Notion fetch, and marks conflict", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");

    notionMocks.readNotionPageAsDocument.mockImplementation(async () => {
      testState.document = {
        ...testState.document,
        content: "Concurrent local edit",
        updatedAt: "2026-06-01T10:00:05.000Z",
      };
      return {
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: "Remote edit from Notion",
        lastEditedTime: "2026-06-01T10:00:10.000Z",
        warnings: [],
      };
    });

    const status = await pullDocumentFromNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(testState.document.content).toBe("Concurrent local edit");
    expect(testState.link?.state).toBe("conflict");
    expect(Boolean(status.hasConflict)).toBe(true);
    expect(testState.link?.lastSyncedContentHash).toBe(
      hashContentForTest("Local body"),
    );
  });

  it("advances a same-millisecond replacement revision and its sync baseline", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");
    const previous = testState.document.updatedAt;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(previous));
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote same-millisecond edit",
      lastEditedTime: "2026-06-01T10:00:10.000Z",
      warnings: [],
    });
    try {
      await pullDocumentFromNotion("alice@example.com", "doc-1", true);
      expect(testState.document.updatedAt).toBe("2026-06-01T10:00:00.001Z");
      expect(testState.link?.lastPushedLocalUpdatedAt).toBe(
        testState.document.updatedAt,
      );
    } finally {
      vi.useRealTimers();
    }
  });

  it("pulls and updates content cleanly when no concurrent write races it", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");

    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:00:10.000Z",
      warnings: [],
    });

    const status = await pullDocumentFromNotion(
      "alice@example.com",
      "doc-1",
      true,
    );

    expect(testState.document.content).toBe("Remote edit from Notion");
    expect(testState.link?.state).toBe("linked");
    expect(Boolean(testState.link?.hasConflict)).toBe(false);
    expect(testState.link?.lastSyncedContentHash).toBe(
      hashContentForTest("Remote edit from Notion"),
    );
    expect(testState.versions).toContainEqual(
      expect.objectContaining({
        documentId: "doc-1",
        title: "Local title",
        content: "Local body",
      }),
    );
    expect(status.hasConflict).toBe(false);
  });

  it("keeps the ids comments use on videos Notion sends back without them", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");
    const video = '<video src="https://example.com/demo.mp4"';
    testState.document.content = `Local body\n${video} id="video-local1"></video>`;
    testState.link.lastSyncedContentHash = hashContentForTest(
      testState.document.content,
    );
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: `Remote edit from Notion\n${video}></video>`,
      lastEditedTime: "2026-06-01T10:00:10.000Z",
      warnings: [],
    });

    await pullDocumentFromNotion("alice@example.com", "doc-1", true);

    expect(testState.document.content).toBe(
      `Remote edit from Notion\n${video} id="video-local1"></video>`,
    );
  });
});

describe("refreshDocumentSyncStatus", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    testState.document = {
      id: "doc-1",
      ownerEmail: "alice@example.com",
      title: "Local title",
      content: "Local body",
      icon: null,
      updatedAt: "2026-06-01T10:00:00.000Z",
    };
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "notion-page",
      state: "linked",
      lastSyncedAt: "2026-06-01T09:00:00.000Z",
      lastPulledRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastPushedLocalUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastKnownRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local body"),
      hasConflict: false,
      warningsJson: "[]",
    };
    testState.versions = [];

    notionMocks.getNotionConnectionForOwner.mockResolvedValue({
      accessToken: "notion-token",
    });
  });

  it("does not pull (or mutate the document) when auto-sync is off, even if remote changed", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: false,
      },
    );

    expect(notionMocks.readNotionPageAsDocument).not.toHaveBeenCalled();
    expect(testState.document.content).toBe("Local body");
    expect(status.remoteChanged).toBe(true);
    expect(status.localChanged).toBe(false);
  });

  it("pulls when auto-sync is on and only the remote side changed", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });

    await refreshDocumentSyncStatus("alice@example.com", "doc-1", {
      autoSync: true,
    });

    expect(notionMocks.readNotionPageAsDocument).toHaveBeenCalled();
    expect(testState.document.content).toBe("Remote edit from Notion");
  });

  it("releases the sync claim through runActionCleanup so a cancelled agent run cannot strand it", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });
    vi.mocked(runActionCleanup).mockClear();

    await refreshDocumentSyncStatus("alice@example.com", "doc-1", {
      autoSync: true,
    });

    expect(runActionCleanup).toHaveBeenCalledTimes(1);
    expect(testState.link?.syncClaimedAt).toBeNull();
  });

  it("skips the pull instead of racing when another instance already holds the sync claim", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.link.syncClaimedAt = new Date().toISOString();

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: true,
      },
    );

    expect(notionMocks.readNotionPageAsDocument).not.toHaveBeenCalled();
    expect(testState.document.content).toBe("Local body");
    expect(status.remoteChanged).toBe(true);
  });

  it("does not flash a conflict while a save-triggered push holds the sync claim", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.document = {
      ...testState.document,
      content: "Local edit being pushed",
      updatedAt: "2026-06-01T10:00:05.000Z",
    };
    testState.link.syncClaimedAt = new Date().toISOString();
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: true,
      },
    );

    expect(status.localChanged).toBe(true);
    expect(status.remoteChanged).toBe(true);
    expect(status.hasConflict).toBe(false);
    expect(testState.link?.state).toBe("linked");
    expect(Boolean(testState.link?.hasConflict)).toBe(false);
  });

  it("rechecks change flags when the push finishes before the poll acquires the claim", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.document = {
      ...testState.document,
      content: "Local edit that just finished pushing",
      updatedAt: "2026-06-01T10:00:05.000Z",
    };
    testState.link.syncClaimedAt = new Date().toISOString();
    notionMocks.fetchNotionPage.mockImplementation(async () => {
      testState.link = {
        ...testState.link,
        state: "linked",
        lastSyncedAt: "2026-06-01T10:30:00.000Z",
        lastPulledRemoteUpdatedAt: "2026-06-01T10:30:00.000Z",
        lastPushedLocalUpdatedAt: testState.document.updatedAt,
        lastKnownRemoteUpdatedAt: "2026-06-01T10:30:00.000Z",
        lastSyncedContentHash: hashContentForTest(testState.document.content),
        hasConflict: false,
        syncClaimedAt: null,
      };
      return {
        id: "notion-page",
        last_edited_time: "2026-06-01T10:30:00.000Z",
      };
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: true,
      },
    );

    expect(status.localChanged).toBe(false);
    expect(status.remoteChanged).toBe(false);
    expect(status.hasConflict).toBe(false);
    expect(testState.link?.state).toBe("linked");
    expect(testState.link?.syncClaimedAt).toBeNull();
  });

  it("hash-verifies a timestamp bump before auto-syncing instead of flashing a conflict", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.document = {
      ...testState.document,
      content: "Local edit ready to push",
      updatedAt: "2026-06-01T10:00:05.000Z",
    };
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });
    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local edit ready to push",
      lastEditedTime: "2026-06-01T10:31:00.000Z",
      warnings: [],
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: true,
      },
    );

    expect(notionMocks.pushDocumentToNotionPage).toHaveBeenCalledTimes(1);
    expect(status.hasConflict).toBe(false);
    expect(status.localChanged).toBe(false);
    expect(status.remoteChanged).toBe(false);
    expect(testState.link?.state).toBe("linked");
  });

  it("preserves a Content-only Tabler icon when pulling newer Notion content", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");
    const icon = JSON.stringify({
      version: 1,
      kind: "library",
      library: "tabler",
      name: "book",
      color: "blue",
    });
    testState.document.icon = icon;
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:00:10.000Z",
      warnings: [],
    });

    await pullDocumentFromNotion("alice@example.com", "doc-1", true);

    expect(testState.document.content).toBe("Remote edit from Notion");
    expect(testState.document.icon).toBe(icon);
  });

  it("reports hash-verified change flags without pushing when auto-sync is off", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.document = {
      ...testState.document,
      content: "Local edit waiting for manual push",
      updatedAt: "2026-06-01T10:00:05.000Z",
    };
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: false,
      },
    );

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(status.hasConflict).toBe(false);
    expect(status.localChanged).toBe(true);
    expect(status.remoteChanged).toBe(false);
    expect(testState.link?.state).toBe("linked");
  });

  it("still persists a conflict when both content hashes genuinely changed", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.document = {
      ...testState.document,
      content: "Independent local edit",
      updatedAt: "2026-06-01T10:00:05.000Z",
    };
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Independent remote edit",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: true,
      },
    );

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(status.hasConflict).toBe(true);
    expect(testState.link?.state).toBe("conflict");
    expect(Boolean(testState.link?.hasConflict)).toBe(true);
  });

  it("lets timestamps decide when a baseline from the earlier canonical form no longer matches", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    // Main stored Notion's `a\_b` as `a\\_b`, and its baseline matches
    // neither side now. Neither side has changed since.
    testState.document = {
      ...testState.document,
      content: "a\\\\_b",
      updatedAt: "2026-06-01T09:00:00.000Z",
    };
    testState.link.lastSyncedContentHash = legacyHashForTest("a\\\\\\_b");
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "a\\_b",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      { autoSync: true },
    );

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(status.localChanged).toBe(false);
    expect(status.remoteChanged).toBe(false);
    expect(status.hasConflict).toBe(false);
    expect(testState.document.content).toBe("a\\\\_b");
  });

  it("still lets a baseline from the earlier canonical form that matches decide", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.link.lastSyncedContentHash = legacyHashForTest("Local body");
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      { autoSync: true },
    );

    // The document's timestamp is past the last push, but its hash matches.
    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(status.localChanged).toBe(false);
  });

  it("lets a v2 baseline that still matches decide", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.link.lastSyncedContentHash = v2HashForTest("Local body");
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      { autoSync: true },
    );

    expect(notionMocks.readNotionPageAsDocument).not.toHaveBeenCalled();
    expect(status.localChanged).toBe(false);
    expect(status.remoteChanged).toBe(false);
  });

  it.each([
    // Main saved a line break inside inline code as a tag between backticks.
    ["`a<br>b` here", "`a`<br>`b` here"],
    // It wrote code of only spaces around a line break without padding,
    // which now reads as `<br>`.
    ["` <br> `", "` `<br>` `"],
  ])(
    "pulls Notion's line break back into %j, last synced in v2",
    async (stored, pulled) => {
      const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

      testState.document = {
        ...testState.document,
        content: stored,
        updatedAt: "2026-06-01T09:00:00.000Z",
      };
      testState.link.lastSyncedContentHash = v2HashForTest(stored);
      notionMocks.fetchNotionPage.mockResolvedValue({
        id: "notion-page",
        last_edited_time: "2026-06-01T09:00:00.000Z",
      });
      notionMocks.readNotionPageAsDocument.mockResolvedValue({
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: pulled,
        lastEditedTime: "2026-06-01T09:00:00.000Z",
        warnings: [],
      });

      const status = await refreshDocumentSyncStatus(
        "alice@example.com",
        "doc-1",
        { autoSync: true },
      );

      expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
      expect(testState.document.content).toBe(pulled);
      expect(testState.link.lastSyncedContentHash).toBe(
        hashContentForTest(pulled),
      );
      expect(status.hasConflict).toBe(false);
      expect(status.remoteChanged).toBe(false);
      expect(status.localChanged).toBe(false);
    },
  );

  it("pushes a local edit to a page with a line break in code, last synced in v2, instead of flagging a conflict", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.document = {
      ...testState.document,
      content: "`a<br>b` and an edit",
      updatedAt: "2026-06-01T10:00:00.000Z",
    };
    testState.link.lastSyncedContentHash = v2HashForTest("`a<br>b`");
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "`a`<br>`b`",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });
    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "`a`<br>`b` and an edit",
      lastEditedTime: "2026-06-01T10:05:00.000Z",
      warnings: [],
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      { autoSync: true },
    );

    expect(notionMocks.pushDocumentToNotionPage).toHaveBeenCalledTimes(1);
    expect(status.hasConflict).toBe(false);
    expect(testState.link?.state).toBe("linked");
    expect(testState.document.content).toBe("`a`<br>`b` and an edit");
  });

  it("keeps a local edit saved while it pulls Notion's line break back, last synced in v2", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.document = {
      ...testState.document,
      content: "`a<br>b`",
      updatedAt: "2026-06-01T09:00:00.000Z",
    };
    testState.link.lastSyncedContentHash = v2HashForTest("`a<br>b`");
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockImplementation(async () => {
      testState.document = {
        ...testState.document,
        content: "`a<br>b` and an edit",
        updatedAt: "2026-06-01T10:00:05.000Z",
      };
      return {
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: "`a`<br>`b`",
        lastEditedTime: "2026-06-01T09:00:00.000Z",
        warnings: [],
      };
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      { autoSync: true },
    );

    expect(testState.document.content).toBe("`a<br>b` and an edit");
    expect(testState.link.lastSyncedContentHash).toBe(
      v2HashForTest("`a<br>b`"),
    );
    expect(testState.link.state).toBe("linked");
    expect(status.localChanged).toBe(true);
  });

  it("proceeds with the pull when a stale claim (older than the staleness window) is held", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    testState.link.syncClaimedAt = new Date(Date.now() - 60_000).toISOString();

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });

    await refreshDocumentSyncStatus("alice@example.com", "doc-1", {
      autoSync: true,
    });

    expect(notionMocks.readNotionPageAsDocument).toHaveBeenCalled();
    expect(testState.document.content).toBe("Remote edit from Notion");
    expect(testState.link?.syncClaimedAt).toBeNull();
  });

  it("marks conflict instead of overwriting when a local save races the auto-pull", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockImplementation(async () => {
      testState.document = {
        ...testState.document,
        content: "Concurrent local edit",
        updatedAt: "2026-06-01T10:00:05.000Z",
      };
      return {
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: "Remote edit from Notion",
        lastEditedTime: "2026-06-01T10:30:00.000Z",
        warnings: [],
      };
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: true,
      },
    );

    expect(testState.document.content).toBe("Concurrent local edit");
    expect(status.hasConflict).toBe(true);
  });
});

describe("pushDocumentToNotion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    testState.document = {
      id: "doc-1",
      ownerEmail: "alice@example.com",
      title: "Local title",
      content: "Local body",
      icon: null,
      updatedAt: "2026-06-01T10:00:00.000Z",
    };
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "notion-page",
      state: "linked",
      lastSyncedAt: "2026-06-01T09:00:00.000Z",
      lastPulledRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastPushedLocalUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastKnownRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local body"),
      hasConflict: false,
      warningsJson: "[]",
    };
    testState.versions = [];

    notionMocks.getNotionConnectionForOwner.mockResolvedValue({
      accessToken: "notion-token",
    });
  });

  it("surfaces a conflict instead of force-pushing when Notion changed within the same minute", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    testState.document.content = "Local edit typed just now";

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Teammate's same-minute Notion edit",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });

    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(status.hasConflict).toBe(true);
    expect(testState.link?.state).toBe("conflict");
  });

  it("keeps a recorded conflict on a page last synced in v2 when pushed without force", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    testState.document.content = "Local edit typed just now";
    // Recording the conflict moved the known remote time to the Notion edit.
    testState.link = {
      ...testState.link,
      state: "conflict",
      lastKnownRemoteUpdatedAt: "2026-06-01T10:30:00.000Z",
      lastSyncedContentHash: v2HashForTest("Local body"),
      hasConflict: true,
    };
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Teammate's Notion edit",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });

    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(status.hasConflict).toBe(true);
    expect(testState.link?.state).toBe("conflict");
  });

  it("pushes normally when the remote hash still matches the baseline", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    testState.document.content = "Local edit typed just now";

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });
    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local edit typed just now",
      lastEditedTime: "2026-06-01T10:05:00.000Z",
      warnings: [],
    });

    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(notionMocks.pushDocumentToNotionPage).toHaveBeenCalled();
    expect(status.hasConflict).toBe(false);
    expect(testState.document.content).toBe("Local edit typed just now");
  });

  it("keeps the ids comments use on videos when Notion reads the push back", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");
    const local =
      'Local edit\n<video src="https://example.com/demo.mp4" id="video-local1"></video>';
    testState.document.content = local;
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });
    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: canonicalizeNotionNfm(local),
      lastEditedTime: "2026-06-01T10:05:00.000Z",
      warnings: [],
    });

    await pushDocumentToNotion("alice@example.com", "doc-1", false);

    expect(canonicalizeNotionNfm(local)).not.toContain("video-local1");
    expect(testState.document.content).toBe(local);
  });

  it("does not overwrite a newer local save with post-push normalized content", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.pushDocumentToNotionPage.mockImplementation(async () => {
      testState.document = {
        ...testState.document,
        content: "Newer local save mid-push",
        updatedAt: "2026-06-01T10:00:05.000Z",
      };
      return {
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: "Normalized pre-push content",
        lastEditedTime: "2026-06-01T10:05:00.000Z",
        warnings: [],
      };
    });

    await pushDocumentToNotion("alice@example.com", "doc-1", true);

    expect(testState.document.content).toBe("Newer local save mid-push");
    expect(testState.versions).toHaveLength(0);
  });

  it("leaves localChanged false when Notion's post-push readback normalizes the content (n-C)", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    testState.document.content = "Local edit typed just now";

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });
    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local edit typed just now (normalized)",
      lastEditedTime: "2026-06-01T10:05:00.000Z",
      warnings: [],
    });

    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(status.localChanged).toBe(false);
    expect(testState.document.content).toBe(
      "Local edit typed just now (normalized)",
    );
    expect(testState.versions).toContainEqual(
      expect.objectContaining({
        documentId: "doc-1",
        title: "Local title",
        content: "Local edit typed just now",
      }),
    );
    expect(testState.link?.lastSyncedContentHash).toBe(
      hashContentForTest("Local edit typed just now (normalized)"),
    );
  });

  it("converges the baseline instead of flagging a phantom conflict when content already matches", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    testState.document.content = "Content already applied both sides";

    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:05:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Content already applied both sides",
      lastEditedTime: "2026-06-01T09:05:00.000Z",
      warnings: [],
    });

    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(Boolean(status.hasConflict)).toBe(false);
    expect(testState.link?.state).toBe("linked");
    expect(testState.link?.lastSyncedContentHash).toBe(
      hashContentForTest("Content already applied both sides"),
    );
  });
});

describe("pullDocumentFromNotion / pushDocumentToNotion sync claim (n-B)", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.clearAllMocks();
    testState.document = {
      id: "doc-1",
      ownerEmail: "alice@example.com",
      title: "Local title",
      content: "Local body",
      icon: null,
      updatedAt: "2026-06-01T10:00:00.000Z",
    };
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "notion-page",
      state: "linked",
      lastSyncedAt: "2026-06-01T09:00:00.000Z",
      lastPulledRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastPushedLocalUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastKnownRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local body"),
      hasConflict: false,
      warningsJson: "[]",
      syncClaimedAt: null as string | null,
    };

    notionMocks.getNotionConnectionForOwner.mockResolvedValue({
      accessToken: "notion-token",
    });
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("rejects a push while another instance holds the claim, without calling Notion (n-B)", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    testState.link.syncClaimedAt = new Date().toISOString();
    testState.document.content = "A local edit typed just now";

    const promise = pushDocumentToNotion("alice@example.com", "doc-1", false);
    await vi.advanceTimersByTimeAsync(450);
    const status = await promise;

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(status.documentId).toBe("doc-1");
    expect(testState.document.content).toBe("A local edit typed just now");
  });

  it("rejects a pull while another instance holds the claim, without calling Notion (n-B)", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");

    testState.link.syncClaimedAt = new Date().toISOString();

    const promise = pullDocumentFromNotion("alice@example.com", "doc-1", true);
    await vi.advanceTimersByTimeAsync(450);
    const status = await promise;

    expect(notionMocks.readNotionPageAsDocument).not.toHaveBeenCalled();
    expect(status.documentId).toBe("doc-1");
    expect(testState.document.content).toBe("Local body");
  });

  it("succeeds once the claim frees up mid-retry", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    testState.link.syncClaimedAt = new Date().toISOString();
    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:05:00.000Z",
      warnings: [],
    });

    const promise = pushDocumentToNotion("alice@example.com", "doc-1", false);
    testState.link.syncClaimedAt = null;
    await vi.advanceTimersByTimeAsync(450);
    const status = await promise;

    expect(notionMocks.pushDocumentToNotionPage).toHaveBeenCalled();
    expect(status.hasConflict).toBe(false);
  });

  it("preserves a Content-only Tabler icon after pushing and reading back from Notion", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");
    const icon = JSON.stringify({
      version: 1,
      kind: "library",
      library: "tabler",
      name: "book",
      color: "blue",
    });
    testState.document.icon = icon;
    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:05:00.000Z",
      warnings: [],
    });

    const promise = pushDocumentToNotion("alice@example.com", "doc-1", false);
    await vi.advanceTimersByTimeAsync(450);
    await promise;

    expect(notionMocks.pushDocumentToNotionPage).toHaveBeenCalled();
    expect(testState.document.icon).toBe(icon);
  });

  it("releases the claim after a push error so a subsequent push is not permanently blocked", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");

    notionMocks.pushDocumentToNotionPage.mockRejectedValueOnce(
      new Error("Notion is down"),
    );

    await expect(
      pushDocumentToNotion("alice@example.com", "doc-1", false),
    ).rejects.toThrow("Notion is down");
    expect(testState.link?.syncClaimedAt).toBeNull();

    notionMocks.pushDocumentToNotionPage.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:05:00.000Z",
      warnings: [],
    });
    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );
    expect(status.hasConflict).toBe(false);
  });

  it("releases the claim after a pull error so a subsequent pull is not permanently blocked", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");

    notionMocks.readNotionPageAsDocument.mockRejectedValueOnce(
      new Error("Notion is down"),
    );

    await expect(
      pullDocumentFromNotion("alice@example.com", "doc-1", true),
    ).rejects.toThrow("Notion is down");
    expect(testState.link?.syncClaimedAt).toBeNull();

    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:00:10.000Z",
      warnings: [],
    });
    const status = await pullDocumentFromNotion(
      "alice@example.com",
      "doc-1",
      true,
    );
    expect(status.hasConflict).toBe(false);
    expect(testState.document.content).toBe("Remote edit from Notion");
  });

  it("refreshDocumentSyncStatus's auto-pull does not double-claim or double-release", async () => {
    const { refreshDocumentSyncStatus } = await import("./notion-sync.js");

    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });

    const status = await refreshDocumentSyncStatus(
      "alice@example.com",
      "doc-1",
      {
        autoSync: true,
      },
    );

    expect(testState.document.content).toBe("Remote edit from Notion");
    expect(testState.link?.syncClaimedAt).toBeNull();
    expect(status.hasConflict).toBe(false);
  });
});

describe("resolveDocumentSyncConflict", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws instead of defaulting an invalid direction to a force-push", async () => {
    const { resolveDocumentSyncConflict } = await import("./notion-sync.js");

    await expect(
      resolveDocumentSyncConflict(
        "alice@example.com",
        "doc-1",
        undefined as unknown as "pull",
      ),
    ).rejects.toThrow(/pull.*push/i);
    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
  });
});

describe("a page that takes body writes through its live copy", () => {
  const page = {
    id: "doc-1",
    ownerEmail: "alice@example.com",
    title: "Local title",
    content: "Local body",
    icon: null as string | null,
    updatedAt: "2026-06-01T10:00:00.000Z",
  };

  beforeEach(() => {
    vi.clearAllMocks();
    testState.document = { ...page };
    testState.link = {
      documentId: "doc-1",
      ownerEmail: "alice@example.com",
      remotePageId: "notion-page",
      state: "linked",
      lastSyncedAt: "2026-06-01T09:00:00.000Z",
      lastPulledRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastPushedLocalUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastKnownRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local body"),
      hasConflict: false,
      warningsJson: "[]",
      syncClaimedAt: null as string | null,
    };
    testState.versions = [];
    liveCopyPages.add("doc-1");

    notionMocks.getNotionConnectionForOwner.mockResolvedValue({
      accessToken: "notion-token",
    });
  });

  afterEach(() => {
    liveCopyPages.clear();
  });

  it("refuses a pull that changes the body and leaves the page as it was", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Remote edit from Notion",
      lastEditedTime: "2026-06-01T10:00:10.000Z",
      warnings: [],
    });

    await expect(
      pullDocumentFromNotion("alice@example.com", "doc-1", true),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      statusCode: 409,
      details: { documentId: "doc-1", operation: "Notion sync" },
    });

    expect(testState.document).toEqual(page);
    expect(testState.versions).toEqual([]);
    expect(testState.link?.lastSyncedContentHash).toBe(
      hashContentForTest("Local body"),
    );
    expect(testState.link?.syncClaimedAt).toBeNull();
  });

  it("applies a pull that changes only the title", async () => {
    const { pullDocumentFromNotion } = await import("./notion-sync.js");
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Remote title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T10:00:10.000Z",
      warnings: [],
    });

    const status = await pullDocumentFromNotion(
      "alice@example.com",
      "doc-1",
      true,
    );

    expect(testState.document.title).toBe("Remote title");
    expect(testState.document.content).toBe("Local body");
    expect(testState.link?.state).toBe("linked");
    expect(status.hasConflict).toBe(false);
  });

  it("refuses a push before it writes to Notion", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");
    testState.document.content = "Local edit typed just now";
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });

    await expect(
      pushDocumentToNotion("alice@example.com", "doc-1", false),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      statusCode: 409,
      details: { documentId: "doc-1", operation: "Notion push" },
    });

    expect(notionMocks.pushDocumentToNotionPage).not.toHaveBeenCalled();
    expect(notionMocks.createNotionPageWithMarkdown).not.toHaveBeenCalled();
    expect(notionMocks.notionFetch).not.toHaveBeenCalled();
    expect(testState.document).toEqual({
      ...page,
      content: "Local edit typed just now",
    });
    expect(testState.versions).toEqual([]);
    expect(testState.link?.syncClaimedAt).toBeNull();
  });

  it("records a push that Notion took while the page took its live copy, keeps the page's body, and shows Notion's changed copy as a remote change", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");
    liveCopyPages.delete("doc-1");
    testState.document.content = "Local edit typed just now";
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });
    notionMocks.pushDocumentToNotionPage.mockImplementationOnce(async () => {
      liveCopyPages.add("doc-1");
      return {
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: "Notion's copy of the local edit",
        lastEditedTime: "2026-06-01T10:05:00.000Z",
        warnings: [],
      };
    });

    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(notionMocks.pushDocumentToNotionPage).toHaveBeenCalledTimes(1);
    expect(testState.document).toEqual({
      ...page,
      content: "Local edit typed just now",
    });
    expect(testState.link).toMatchObject({
      state: "linked",
      lastPulledRemoteUpdatedAt: "2026-06-01T09:00:00.000Z",
      lastKnownRemoteUpdatedAt: "2026-06-01T10:05:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local edit typed just now"),
    });
    expect(status).toMatchObject({
      hasConflict: false,
      remoteChanged: true,
      localChanged: false,
    });
  });

  it("records a push that Notion took unchanged as pulled when the page took its live copy and a later edit", async () => {
    const { pushDocumentToNotion } = await import("./notion-sync.js");
    liveCopyPages.delete("doc-1");
    testState.document.content = "Local edit typed just now";
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "notion-page",
      last_edited_time: "2026-06-01T09:00:00.000Z",
    });
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "notion-page",
      title: "Local title",
      icon: null,
      content: "Local body",
      lastEditedTime: "2026-06-01T09:00:00.000Z",
      warnings: [],
    });
    notionMocks.pushDocumentToNotionPage.mockImplementationOnce(async () => {
      liveCopyPages.add("doc-1");
      testState.document = {
        ...testState.document,
        content: "A tab's edit after the push",
      };
      return {
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: "Local edit typed just now",
        lastEditedTime: "2026-06-01T10:05:00.000Z",
        warnings: [],
      };
    });

    const status = await pushDocumentToNotion(
      "alice@example.com",
      "doc-1",
      false,
    );

    expect(testState.document.content).toBe("A tab's edit after the push");
    expect(testState.link).toMatchObject({
      lastPulledRemoteUpdatedAt: "2026-06-01T10:05:00.000Z",
      lastSyncedContentHash: hashContentForTest("Local edit typed just now"),
    });
    expect(status).toMatchObject({
      hasConflict: false,
      remoteChanged: false,
      localChanged: true,
    });
  });

  it("refuses to link the page before it makes any Notion request", async () => {
    const { createAndLinkNotionPage } = await import("./notion-sync.js");
    testState.link = null;

    await expect(
      createAndLinkNotionPage("alice@example.com", "doc-1", "parent-page"),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      statusCode: 409,
      details: { documentId: "doc-1", operation: "Notion link" },
    });

    expect(notionMocks.fetchNotionPage).not.toHaveBeenCalled();
    expect(notionMocks.notionFetch).not.toHaveBeenCalled();
    expect(notionMocks.createNotionPageWithMarkdown).not.toHaveBeenCalled();
    expect(notionMocks.readNotionPageAsDocument).not.toHaveBeenCalled();
    expect(testState.link).toBeNull();
    expect(testState.document).toEqual(page);
  });

  it("refuses to relink an already linked page instead of answering with its link", async () => {
    const { createAndLinkNotionPage } = await import("./notion-sync.js");
    const link = testState.link;

    await expect(
      createAndLinkNotionPage("alice@example.com", "doc-1", "parent-page"),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      details: { documentId: "doc-1", operation: "Notion link" },
    });

    expect(notionMocks.readNotionPageAsDocument).not.toHaveBeenCalled();
    expect(testState.link).toEqual(link);
    expect(testState.document).toEqual(page);
  });

  it("refuses to link the page to a Notion page before it reads or links one", async () => {
    const { linkDocumentToNotionPage } = await import("./notion-sync.js");
    const link = testState.link;

    await expect(
      linkDocumentToNotionPage("alice@example.com", "doc-1", "other-page"),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      details: { documentId: "doc-1", operation: "Notion link" },
    });

    expect(notionMocks.fetchNotionPage).not.toHaveBeenCalled();
    expect(testState.link).toEqual(link);
    expect(testState.document).toEqual(page);
  });

  it.each([
    ["keeps the link it had", true],
    ["leaves it unlinked", false],
  ])(
    "when the page takes its live copy while it links to a Notion page, refuses before it links and %s",
    async (_name, linked) => {
      const { linkDocumentToNotionPage } = await import("./notion-sync.js");
      liveCopyPages.delete("doc-1");
      if (!linked) testState.link = null;
      const link = testState.link;
      notionMocks.fetchNotionPage.mockImplementationOnce(async () => {
        liveCopyPages.add("doc-1");
        return {
          id: "other-page",
          last_edited_time: "2026-06-01T10:30:00.000Z",
        };
      });
      notionMocks.readNotionPageAsDocument.mockResolvedValue({
        pageId: "other-page",
        title: "Other title",
        icon: null,
        content: "The other page's body",
        lastEditedTime: "2026-06-01T10:30:00.000Z",
        warnings: [],
      });

      await expect(
        linkDocumentToNotionPage("alice@example.com", "doc-1", "other-page"),
      ).rejects.toMatchObject({
        errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
        details: { documentId: "doc-1", operation: "Notion link" },
      });

      expect(notionMocks.readNotionPageAsDocument).not.toHaveBeenCalled();
      expect(testState.document).toEqual(page);
      if (link) {
        expect(testState.link).toMatchObject({
          remotePageId: link.remotePageId,
          state: link.state,
          lastPulledRemoteUpdatedAt: link.lastPulledRemoteUpdatedAt,
          lastKnownRemoteUpdatedAt: link.lastKnownRemoteUpdatedAt,
          lastSyncedContentHash: link.lastSyncedContentHash,
        });
      } else {
        expect(testState.link).toBeNull();
      }
    },
  );

  it.each([
    ["had a link", true],
    ["had none", false],
  ])(
    "keeps a link another operation wrote while a refused link was pulling, when the page %s",
    async (_name, linked) => {
      const { linkDocumentToNotionPage } = await import("./notion-sync.js");
      liveCopyPages.delete("doc-1");
      if (!linked) testState.link = null;
      notionMocks.fetchNotionPage.mockResolvedValueOnce({
        id: "other-page",
        last_edited_time: "2026-06-01T10:30:00.000Z",
      });
      const newerLink = {
        documentId: "doc-1",
        ownerEmail: "alice@example.com",
        remotePageId: "third-page",
        state: "linked",
        lastSyncedContentHash: hashContentForTest("Third body"),
        updatedAt: "2026-06-01T11:00:00.000Z",
      };
      // The page switches after the link went in, so the pull refuses.
      notionMocks.readNotionPageAsDocument.mockImplementationOnce(async () => {
        liveCopyPages.add("doc-1");
        testState.link = { ...testState.link, ...newerLink };
        return {
          pageId: "other-page",
          title: "Other title",
          icon: null,
          content: "The other page's body",
          lastEditedTime: "2026-06-01T10:30:00.000Z",
          warnings: [],
        };
      });

      await expect(
        linkDocumentToNotionPage("alice@example.com", "doc-1", "other-page"),
      ).rejects.toMatchObject({
        errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
        details: { documentId: "doc-1", operation: "Notion sync" },
      });

      expect(notionMocks.readNotionPageAsDocument).toHaveBeenCalledTimes(1);
      expect(testState.document).toEqual(page);
      expect(testState.link).toMatchObject(newerLink);
    },
  );

  it("refuses, instead of answering with the link, when the page takes its live copy while it relinks", async () => {
    const { createAndLinkNotionPage } = await import("./notion-sync.js");
    liveCopyPages.delete("doc-1");
    notionMocks.readNotionPageAsDocument.mockImplementationOnce(async () => {
      liveCopyPages.add("doc-1");
      return {
        pageId: "notion-page",
        title: "Local title",
        icon: null,
        content: "Remote edit from Notion",
        lastEditedTime: "2026-06-01T10:30:00.000Z",
        warnings: [],
      };
    });

    await expect(
      createAndLinkNotionPage("alice@example.com", "doc-1", "parent-page"),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      details: { documentId: "doc-1", operation: "Notion sync" },
    });
    expect(testState.document).toEqual(page);
  });

  it("keeps the link to a Notion page it created when the page takes its live copy before the page takes Notion's copy, and says so", async () => {
    const { createAndLinkNotionPage } = await import("./notion-sync.js");
    liveCopyPages.delete("doc-1");
    testState.link = null;
    notionMocks.fetchNotionPage.mockResolvedValue({
      id: "parent-page",
      last_edited_time: "2026-06-01T10:30:00.000Z",
    });
    notionMocks.createNotionPageWithMarkdown.mockImplementationOnce(
      async () => {
        liveCopyPages.add("doc-1");
        return { id: "new-page", url: "https://notion.so/new-page" };
      },
    );
    notionMocks.readNotionPageAsDocument.mockResolvedValue({
      pageId: "new-page",
      title: "Local title",
      icon: null,
      content: "Notion's copy of the local body",
      lastEditedTime: "2026-06-01T10:30:00.000Z",
      warnings: [],
    });

    await expect(
      createAndLinkNotionPage("alice@example.com", "doc-1", "parent-page"),
    ).rejects.toMatchObject({
      errorCode: "LIVE_BODY_WRITER_UNSUPPORTED",
      statusCode: 409,
      details: {
        documentId: "doc-1",
        operation: "Notion link",
        remotePageId: "new-page",
      },
      message: expect.stringContaining("Created Notion page new-page"),
    });
    expect(testState.document).toEqual(page);
    expect(testState.link).toMatchObject({
      remotePageId: "new-page",
      lastSyncedContentHash: hashContentForTest("Local body"),
    });
  });
});
