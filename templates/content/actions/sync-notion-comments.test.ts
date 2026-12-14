import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  rows: [] as any[],
}));

const notionActionUtilsMocks = vi.hoisted(() => ({
  getNotionDocumentOwner: vi.fn(),
}));

const notionLibMocks = vi.hoisted(() => ({
  getNotionConnectionForOwner: vi.fn(),
  listNotionComments: vi.fn(),
  addNotionComment: vi.fn(),
}));

const notionSyncMocks = vi.hoisted(() => ({
  getSyncLink: vi.fn(),
}));

vi.mock("../server/lib/document-comment-store.js", async () => {
  const { commentStoreInMemory } =
    await import("../server/lib/document-comment-store.test-fixture.js");
  return commentStoreInMemory({
    rows: () => state.rows,
  });
});
vi.mock("./_notion-action-utils.js", () => notionActionUtilsMocks);
vi.mock("../server/lib/notion.js", () => notionLibMocks);
vi.mock("../server/lib/notion-sync.js", () => notionSyncMocks);

vi.mock("../server/db/index.js", () => {
  const db = {
    transaction: async (run: (tx: unknown) => Promise<unknown>) => run(db),
  };
  return { getDb: () => db, schema: {} };
});

import syncNotionComments from "./sync-notion-comments";

async function run(documentId: string) {
  return (syncNotionComments as any).run({ documentId });
}

beforeEach(() => {
  state.rows.length = 0;
  notionActionUtilsMocks.getNotionDocumentOwner.mockReset();
  notionLibMocks.getNotionConnectionForOwner.mockReset();
  notionLibMocks.listNotionComments.mockReset();
  notionLibMocks.addNotionComment.mockReset();
  notionSyncMocks.getSyncLink.mockReset();

  notionActionUtilsMocks.getNotionDocumentOwner.mockResolvedValue(
    "owner-a@example.com",
  );
  notionSyncMocks.getSyncLink.mockResolvedValue({
    remotePageId: "notion-page-1",
  });
  notionLibMocks.getNotionConnectionForOwner.mockResolvedValue({
    accessToken: "token",
  });
});

describe("sync-notion-comments", () => {
  it("resolves the sync link via the document owner, not the requester (n3)", async () => {
    notionLibMocks.listNotionComments.mockResolvedValue([]);

    await run("doc-1");

    expect(notionActionUtilsMocks.getNotionDocumentOwner).toHaveBeenCalledWith(
      "doc-1",
    );
    expect(notionSyncMocks.getSyncLink).toHaveBeenCalledWith(
      "doc-1",
      "owner-a@example.com",
    );
  });

  it("scopes pull-dedup by documentId so a second document linked to the same Notion page still receives comments (n36)", async () => {
    state.rows.push({
      id: "c-existing",
      ownerEmail: "owner-a@example.com",
      documentId: "doc-x",
      threadId: "c-existing",
      parentId: null,
      content: "hello",
      authorEmail: "notion@sync",
      authorName: "Notion",
      notionCommentId: "nc-1",
      resolved: 0,
    });

    notionLibMocks.listNotionComments.mockResolvedValue([
      {
        id: "nc-1",
        rich_text: [{ plain_text: "hello" }],
        created_time: "2026-01-01T00:00:00.000Z",
        created_by: { id: "u1" },
      },
    ]);

    const result = await run("doc-y");

    expect(result).toEqual({ pulled: 1, pushed: 0 });
    const docYRows = state.rows.filter((r) => r.documentId === "doc-y");
    expect(docYRows).toHaveLength(1);
    expect(docYRows[0].notionCommentId).toBe("nc-1");
  });

  it("does not re-pull a comment already recorded for the same document", async () => {
    state.rows.push({
      id: "c-existing",
      ownerEmail: "owner-a@example.com",
      documentId: "doc-1",
      threadId: "c-existing",
      parentId: null,
      content: "hello",
      authorEmail: "notion@sync",
      authorName: "Notion",
      notionCommentId: "nc-1",
      notionDiscussionId: "nc-1",
      resolved: 0,
    });

    notionLibMocks.listNotionComments.mockResolvedValue([
      {
        id: "nc-1",
        discussion_id: "nc-1",
        rich_text: [{ plain_text: "hello" }],
        created_time: "2026-01-01T00:00:00.000Z",
        created_by: { id: "u1" },
      },
    ]);

    const result = await run("doc-1");

    expect(result).toEqual({ pulled: 0, pushed: 0 });
    expect(state.rows).toHaveLength(1);
  });

  it("pulls a reply threaded under its local root comment (n-D)", async () => {
    notionLibMocks.listNotionComments.mockResolvedValue([
      {
        id: "nc-root",
        discussion_id: "nc-root",
        rich_text: [{ plain_text: "top-level comment" }],
        created_time: "2026-01-01T00:00:00.000Z",
        created_by: { id: "u1" },
      },
      {
        id: "nc-reply",
        discussion_id: "nc-root",
        rich_text: [{ plain_text: "a reply" }],
        created_time: "2026-01-01T00:01:00.000Z",
        created_by: { id: "u2" },
      },
    ]);

    const result = await run("doc-1");

    expect(result).toEqual({ pulled: 2, pushed: 0 });
    const root = state.rows.find((r) => r.notionCommentId === "nc-root");
    const reply = state.rows.find((r) => r.notionCommentId === "nc-reply");
    expect(root).toBeDefined();
    expect(root!.parentId).toBeNull();
    expect(root!.notionDiscussionId).toBe("nc-root");
    expect(reply).toBeDefined();
    expect(reply!.parentId).toBe(root!.id);
    expect(reply!.threadId).toBe(root!.threadId);
  });

  it("pulls a reply threaded under its local root even when Notion returns the reply first (n-D)", async () => {
    notionLibMocks.listNotionComments.mockResolvedValue([
      {
        id: "nc-reply",
        discussion_id: "nc-root",
        rich_text: [{ plain_text: "a reply" }],
        created_time: "2026-01-01T00:01:00.000Z",
        created_by: { id: "u2" },
      },
      {
        id: "nc-root",
        discussion_id: "nc-root",
        rich_text: [{ plain_text: "top-level comment" }],
        created_time: "2026-01-01T00:00:00.000Z",
        created_by: { id: "u1" },
      },
    ]);

    const result = await run("doc-1");

    expect(result).toEqual({ pulled: 2, pushed: 0 });
    const root = state.rows.find((r) => r.notionCommentId === "nc-root");
    const reply = state.rows.find((r) => r.notionCommentId === "nc-reply");
    expect(reply!.parentId).toBe(root!.id);
    expect(reply!.threadId).toBe(root!.threadId);
  });

  it("pushes a reply using discussion_id so it threads under the existing Notion discussion (n-D)", async () => {
    state.rows.push({
      id: "local-root",
      ownerEmail: "owner-a@example.com",
      documentId: "doc-1",
      threadId: "local-root",
      parentId: null,
      content: "root comment",
      authorEmail: "alice@example.com",
      authorName: "Alice",
      notionCommentId: "nc-root",
      notionDiscussionId: "nc-root",
      resolved: 0,
    });
    state.rows.push({
      id: "local-reply",
      ownerEmail: "owner-a@example.com",
      documentId: "doc-1",
      threadId: "local-root",
      parentId: "local-root",
      content: "a local reply",
      authorEmail: "alice@example.com",
      authorName: "Alice",
      notionCommentId: null,
      notionDiscussionId: null,
      resolved: 0,
    });

    notionLibMocks.listNotionComments.mockResolvedValue([]);
    notionLibMocks.addNotionComment.mockResolvedValue({
      id: "nc-reply",
      discussionId: "nc-root",
    });

    const result = await run("doc-1");

    expect(result).toEqual({ pulled: 0, pushed: 1 });
    expect(notionLibMocks.addNotionComment).toHaveBeenCalledWith(
      "notion-page-1",
      "a local reply",
      "token",
      "nc-root",
    );
    const reply = state.rows.find((r) => r.id === "local-reply");
    expect(reply!.notionCommentId).toBe("nc-reply");
    expect(reply!.notionDiscussionId).toBe("nc-root");
  });

  it("pushes a brand-new thread (root + reply both unsynced) so the reply threads under the root's freshly created discussion (n-D)", async () => {
    state.rows.push({
      id: "local-root",
      ownerEmail: "owner-a@example.com",
      documentId: "doc-1",
      threadId: "local-root",
      parentId: null,
      content: "new root comment",
      authorEmail: "alice@example.com",
      authorName: "Alice",
      notionCommentId: null,
      notionDiscussionId: null,
      resolved: 0,
    });
    state.rows.push({
      id: "local-reply",
      ownerEmail: "owner-a@example.com",
      documentId: "doc-1",
      threadId: "local-root",
      parentId: "local-root",
      content: "new local reply",
      authorEmail: "alice@example.com",
      authorName: "Alice",
      notionCommentId: null,
      notionDiscussionId: null,
      resolved: 0,
    });

    notionLibMocks.listNotionComments.mockResolvedValue([]);
    notionLibMocks.addNotionComment.mockImplementation(
      async (_pageId, _text, _token, discussionId) => {
        if (!discussionId) {
          return { id: "nc-new-root", discussionId: "nc-new-root" };
        }
        return { id: "nc-new-reply", discussionId };
      },
    );

    const result = await run("doc-1");

    expect(result).toEqual({ pulled: 0, pushed: 2 });
    expect(notionLibMocks.addNotionComment).toHaveBeenNthCalledWith(
      1,
      "notion-page-1",
      "new root comment",
      "token",
      null,
    );
    expect(notionLibMocks.addNotionComment).toHaveBeenNthCalledWith(
      2,
      "notion-page-1",
      "new local reply",
      "token",
      "nc-new-root",
    );
    const reply = state.rows.find((r) => r.id === "local-reply");
    expect(reply!.notionDiscussionId).toBe("nc-new-root");
  });

  it("pushes only the page body's threads, not those in another Blocks field tab", async () => {
    const comment = (id: string, content: string, fieldId: string | null) => ({
      id,
      ownerEmail: "owner-a@example.com",
      documentId: "doc-1",
      threadId: id,
      parentId: null,
      content,
      authorEmail: "alice@example.com",
      authorName: "Alice",
      notionCommentId: null,
      notionDiscussionId: null,
      resolved: 0,
      fieldId,
    });
    state.rows.push(comment("body-root", "on the body", null));
    state.rows.push(comment("notes-root", "on the Notes tab", "field-notes"));

    notionLibMocks.listNotionComments.mockResolvedValue([]);
    notionLibMocks.addNotionComment.mockResolvedValue({
      id: "nc-body",
      discussionId: "nc-body",
    });

    const result = await run("doc-1");

    expect(result).toEqual({ pulled: 0, pushed: 1 });
    expect(notionLibMocks.addNotionComment).toHaveBeenCalledTimes(1);
    expect(notionLibMocks.addNotionComment).toHaveBeenCalledWith(
      "notion-page-1",
      "on the body",
      "token",
      null,
    );
    const notes = state.rows.find((r) => r.id === "notes-root");
    expect(notes!.notionCommentId).toBeNull();
  });

  it("re-syncing does not duplicate an already-pulled threaded reply (n-D)", async () => {
    notionLibMocks.listNotionComments.mockResolvedValue([
      {
        id: "nc-root",
        discussion_id: "nc-root",
        rich_text: [{ plain_text: "top-level comment" }],
        created_time: "2026-01-01T00:00:00.000Z",
        created_by: { id: "u1" },
      },
      {
        id: "nc-reply",
        discussion_id: "nc-root",
        rich_text: [{ plain_text: "a reply" }],
        created_time: "2026-01-01T00:01:00.000Z",
        created_by: { id: "u2" },
      },
    ]);

    const first = await run("doc-1");
    expect(first).toEqual({ pulled: 2, pushed: 0 });
    expect(state.rows).toHaveLength(2);

    const second = await run("doc-1");
    expect(second).toEqual({ pulled: 0, pushed: 0 });
    expect(state.rows).toHaveLength(2);
  });
});
