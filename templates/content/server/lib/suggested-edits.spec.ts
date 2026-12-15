import {
  initProseMirrorDoc,
  prosemirrorJSONToYXmlFragment,
  yDocToProsemirrorJSON,
} from "@tiptap/y-tiptap";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import type { PrimaryBlocksField } from "../../actions/_blocks-field-identity";
import { markdownSuggestionOperationsForEditorRevision } from "../../app/components/editor/suggestions/markdown-operation";
import { createContentEditorStructuralSchema } from "../../shared/content-editor-structural-schema";
import { docToNfm, nfmToDoc } from "../../shared/nfm";
import { suggestionPlacementForRange } from "../../shared/suggestion-placement";

type BlocksHelpers = typeof import("../../actions/_blocks-field-identity");

const exclusions = vi.fn(async () => ({ rows: [] }));
const lockPrimaryBlocksFields = vi.fn(
  async (
    _db: Parameters<BlocksHelpers["lockPrimaryBlocksFields"]>[0],
    _documentId: string,
  ): Promise<PrimaryBlocksField[]> => [],
);
const persistBlocksFieldIdentity = vi.fn(async () => ({}));
const present = vi.fn(
  async (
    _client: unknown,
    _documentId: string,
  ): Promise<
    Array<{ clientId: number; state: string; lastSeen: number }>
  > => [],
);
vi.mock("@agent-native/core/collab", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/collab")>()),
  loadAwarenessRows: vi.fn(async () => []),
  loadAwarenessRowsWith: present,
}));
vi.mock("@agent-native/core/feature-flags", () => ({
  isFeatureFlagEnabled: vi.fn(async () => true),
}));
vi.mock("@agent-native/core/db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/db")>()),
  getDbExec: () => ({ execute: exclusions }),
}));
vi.mock("../../actions/_blocks-field-identity.js", () => ({
  lockPrimaryBlocksFields,
  persistBlocksFieldIdentity,
}));

const {
  acceptedSuggestionRequestSource,
  applyMarkdownSuggestionOperation,
  contentDocumentSuggestionAdapter,
  publishPersistedAcceptedSuggestion,
} = await import("./suggested-edits");
const { AGENT_CLIENT_ID } = await import("@agent-native/core/collab");

const operation = {
  ordinal: 0,
  kind: "replace_text",
  targetId: "body",
  before: { markdown: "Before" },
  after: { markdown: "After" },
  anchor: { prefix: "", suffix: "" },
  schemaVersion: 1,
};

const access = {
  role: "commenter" as const,
  resource: {
    id: "doc-1",
    content: "Before",
    bodyRevision: 0,
    updatedAt: "rev-1",
    trashedAt: null,
    sourceMode: null,
    sourceKind: null,
    sourcePath: null,
  },
};

function decisionCoordination() {
  const persistSync = vi.fn(async () => ({
    source: "action",
    type: "change",
    version: 1,
  }));
  return {
    ydoc: {
      doc: new Y.Doc(),
      baseVersion: null,
      persist: vi.fn(async () => {}),
    },
    sync: {
      persist: persistSync,
      isPersisted: () => persistSync.mock.calls.length > 0,
      publish: vi.fn(),
    },
  };
}

describe("Content document suggestion adapter", () => {
  beforeEach(() => {
    exclusions.mockClear();
    lockPrimaryBlocksFields.mockClear();
    lockPrimaryBlocksFields.mockResolvedValue([]);
    persistBlocksFieldIdentity.mockClear();
  });

  it.each([
    ["browser-tab-1", undefined],
    ["agent", "agent"],
  ])(
    "routes accepted suggestion request source %s as %s",
    (requestSource, expected) => {
      expect(acceptedSuggestionRequestSource(requestSource)).toBe(expected);
    },
  );

  it("validates a proposal without mutating canonical content", async () => {
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [operation],
        ctx: { suggestionAccess: access },
      }),
    ).resolves.toEqual([operation]);
    expect(exclusions).toHaveBeenCalledTimes(3);
    expect(exclusions).toHaveBeenCalledWith(
      expect.objectContaining({
        sql: expect.stringContaining("content_database_items"),
      }),
    );
  });

  it("accepts an editor-normalized proposal against its exact raw Page revision", async () => {
    const content =
      "Alpha bravo charlie delta.\n\n- Echo foxtrot golf\n- Hotel india juliet\n- Kilo lima mike";
    const [rawOperation] = markdownSuggestionOperationsForEditorRevision({
      before: content,
      after: content.replace("bravo", "BRAVISSIMO").replace(".\n\n-", ".\n-"),
      replacements: [
        {
          from: content.indexOf("bravo"),
          to: content.indexOf("bravo") + "bravo".length,
        },
      ],
    });

    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [rawOperation!],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content },
          },
        },
      }),
    ).resolves.toEqual([rawOperation]);
    expect(rawOperation!.before.markdown).toBe(content);
  });

  it("validates amendments against transactional canonical state without writing it", async () => {
    const tx = {
      execute: vi.fn(async (query: { sql: string }) => {
        expect(query.sql).toMatch(/^SELECT/);
        if (query.sql.startsWith("SELECT content,")) {
          return {
            rows: [
              { content: "Before", body_revision: 0, updated_at: "rev-1" },
            ],
          };
        }
        return { rows: [] };
      }),
    };
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [operation],
        ctx: {
          transaction: tx,
          suggestionAccess: {
            ...access,
            resource: {
              ...access.resource,
              content: "stale cache",
              updatedAt: "old",
            },
          },
        },
      }),
    ).resolves.toEqual([operation]);
    expect(tx.execute).toHaveBeenCalledTimes(4);
    expect(exclusions).not.toHaveBeenCalled();
  });

  it("rejects amendments when transactional canonical state moved", async () => {
    const tx = {
      execute: vi.fn(async () => ({
        rows: [{ content: "Changed", body_revision: 1, updated_at: "rev-2" }],
      })),
    };
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [operation],
        ctx: { transaction: tx, suggestionAccess: access },
      }),
    ).rejects.toMatchObject({
      errorCode: "suggestion_conflict",
      statusCode: 409,
    });
    expect(tx.execute).toHaveBeenCalledTimes(1);
  });

  it("rejects inline-database pages before creating a pending suggestion", async () => {
    const markdown = 'Before\n\n<InlineDatabase id="db-1" />';
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown },
            after: { markdown: markdown.replace("Before", "After") },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: markdown },
          },
        },
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_body_unavailable",
    });
  });

  it("rejects unsupported after-state before mutating canonical or collaborative content", async () => {
    const tx = {
      execute: vi.fn(async (query: string | { sql: string }) => {
        const sql = typeof query === "string" ? query : query.sql;
        if (sql.startsWith("SELECT id,title")) {
          return {
            rows: [
              {
                id: "doc-1",
                title: "Page",
                content: "Before",
                body_revision: 0,
                owner_email: "owner@example.com",
                updated_at: "rev-1",
                source_mode: null,
                source_kind: null,
                source_path: null,
                trashed_at: null,
              },
            ],
          };
        }
        return { rows: [], rowsAffected: 1 };
      }),
    };
    const coordination = decisionCoordination();
    await expect(
      contentDocumentSuggestionAdapter.apply({
        resourceType: "document",
        resourceId: "doc-1",
        suggestion: {
          id: "suggestion-1",
          revision: 1,
          resourceType: "document",
          resourceId: "doc-1",
          adapterKind: contentDocumentSuggestionAdapter.kind,
          adapterVersion: 1,
          threadId: "thread-1",
          authorEmail: "commenter@example.com",
          actorKind: "human",
          baseRevision: "rev-1",
          status: "pending",
          summary: "Suggest edits",
          ownerEmail: "owner@example.com",
          orgId: null,
          visibility: "private",
          createdAt: "now",
          updatedAt: "now",
          metadata: null,
          operations: [
            {
              ...operation,
              after: {
                markdown: 'After\n\n<InlineDatabase id="db-1" />',
              },
            },
          ],
        },
        operations: [
          {
            ...operation,
            after: { markdown: 'After\n\n<InlineDatabase id="db-1" />' },
          },
        ],
        access,
        ctx: {},
        transaction: tx,
        coordination,
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      errorCode: "suggestion_structure_unsupported",
    });
    expect(lockPrimaryBlocksFields).not.toHaveBeenCalled();
    expect(persistBlocksFieldIdentity).not.toHaveBeenCalled();
    expect(coordination.ydoc.persist).not.toHaveBeenCalled();
    expect(coordination.sync.persist).not.toHaveBeenCalled();
    expect(
      yDocToProsemirrorJSON(coordination.ydoc.doc, "default").content,
    ).toEqual([]);
    expect(
      tx.execute.mock.calls.some(([query]) =>
        (typeof query === "string" ? query : query.sql).startsWith(
          "UPDATE documents",
        ),
      ),
    ).toBe(false);
  });

  it("allows supported text and mark edits beside unchanged readable media", async () => {
    const before = "![Cover](https://example.com/cover.png)\n\nBefore";
    const after = "![Cover](https://example.com/cover.png)\n\n**After**";
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown: before },
            after: { markdown: after },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: before },
          },
        },
      }),
    ).resolves.toHaveLength(1);
  });

  it.each([
    ["adds", "Alpha beta", "Alpha<br>beta"],
    ["removes", "Alpha<br>beta", "Alpha beta"],
  ])("%s a hard break", async (_verb, before, after) => {
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown: before },
            after: { markdown: after },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: before },
          },
        },
      }),
    ).resolves.toHaveLength(1);
  });

  it.each([
    ["adds", "Echo", '<span underline="true">Echo</span>'],
    ["removes", '<span underline="true">Echo</span>', "Echo"],
  ])("%s underline formatting", async (_verb, before, after) => {
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown: before },
            after: { markdown: after },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: before },
          },
        },
      }),
    ).resolves.toHaveLength(1);
  });

  it("allows hard-break and underline edits beside unchanged unsupported structures", async () => {
    const unsupported = [
      "![Cover](https://example.com/cover.png)",
      '<span color="red" data-custom="kept">Neighbor</span>',
    ].join("\n\n");
    const before = `${unsupported}\n\nEcho line`;
    const after = `${unsupported}\n\n<span underline="true">Echo</span><br>line`;
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown: before },
            after: { markdown: after },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: before },
          },
        },
      }),
    ).resolves.toHaveLength(1);
  });

  it.each([
    [
      "color",
      '<span color="red">Echo</span>',
      '<span color="blue" underline="true">Echo</span>',
    ],
    [
      "background color",
      '<span bg_color="yellow_bg">Echo</span>',
      '<span bg_color="blue_bg" underline="true">Echo</span>',
    ],
    [
      "href",
      '<span href="https://before.example">Echo</span>',
      '<span href="https://after.example" underline="true">Echo</span>',
    ],
    [
      "custom attribute",
      '<span data-custom="before">Echo</span>',
      '<span data-custom="after" underline="true">Echo</span>',
    ],
  ])(
    "rejects changing unsupported %s while toggling underline",
    async (_attribute, before, after) => {
      await expect(
        contentDocumentSuggestionAdapter.validateProposal({
          resourceType: "document",
          resourceId: "doc-1",
          baseRevision: "rev-1",
          operations: [
            {
              ...operation,
              before: { markdown: before },
              after: { markdown: after },
            },
          ],
          ctx: {
            suggestionAccess: {
              ...access,
              resource: { ...access.resource, content: before },
            },
          },
        }),
      ).rejects.toMatchObject({
        statusCode: 422,
        errorCode: "suggestion_structure_unsupported",
      });
    },
  );

  it("allows adding a block above unchanged readable media", async () => {
    const image = "![Cover](https://example.com/cover.png)";
    const before = "Intro\n\n" + image + "\n\nOutro";
    const after = "Intro\n\nAdded paragraph.\n\n" + image + "\n\nOutro";
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown: before },
            after: { markdown: after },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: before },
          },
        },
      }),
    ).resolves.toHaveLength(1);
  });

  it("allows removing a block above unchanged readable media", async () => {
    const image = "![Cover](https://example.com/cover.png)";
    const before = "Intro\n\nSpare paragraph.\n\n" + image + "\n\nOutro";
    const after = "Intro\n\n" + image + "\n\nOutro";
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown: before },
            after: { markdown: after },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: before },
          },
        },
      }),
    ).resolves.toHaveLength(1);
  });

  it("rejects relocating otherwise unchanged unsupported media", async () => {
    const image = "![Cover](https://example.com/cover.png)";
    const before = `Text A\n\n${image}\n\nText B`;
    const after = `${image}\n\nText A\n\nChanged Text B`;
    await expect(
      contentDocumentSuggestionAdapter.validateProposal({
        resourceType: "document",
        resourceId: "doc-1",
        baseRevision: "rev-1",
        operations: [
          {
            ...operation,
            before: { markdown: before },
            after: { markdown: after },
          },
        ],
        ctx: {
          suggestionAccess: {
            ...access,
            resource: { ...access.resource, content: before },
          },
        },
      }),
    ).rejects.toMatchObject({
      statusCode: 422,
      errorCode: "suggestion_structure_unsupported",
    });
  });

  it("does not publish a duplicate accepted retry without a persisted event", () => {
    const sync = decisionCoordination().sync;
    publishPersistedAcceptedSuggestion(sync, {
      decision: { outcome: "accepted" },
    });
    expect(sync.publish).not.toHaveBeenCalled();
  });

  it("snapshots and applies with an exact compare-and-swap", async () => {
    const writes: string[] = [];
    const tx = {
      execute: vi.fn(async (query: string | { sql: string }) => {
        const sql = typeof query === "string" ? query : query.sql;
        writes.push(sql);
        if (sql.startsWith("SELECT id,title")) {
          return {
            rows: [
              {
                id: "doc-1",
                title: "Page",
                content: "Before",
                body_revision: 0,
                owner_email: "owner@example.com",
                updated_at: "rev-1",
                source_mode: null,
                source_kind: null,
                source_path: null,
                trashed_at: null,
              },
            ],
          };
        }
        if (sql.startsWith("SELECT id FROM content_database_items")) {
          return { rows: [] };
        }
        return { rows: [], rowsAffected: 1 };
      }),
    };
    const coordination = decisionCoordination();
    await contentDocumentSuggestionAdapter.apply({
      resourceType: "document",
      resourceId: "doc-1",
      suggestion: {
        id: "suggestion-1",
        revision: 1,
        resourceType: "document",
        resourceId: "doc-1",
        adapterKind: contentDocumentSuggestionAdapter.kind,
        adapterVersion: 1,
        threadId: "thread-1",
        authorEmail: "commenter@example.com",
        actorKind: "human",
        baseRevision: "rev-1",
        status: "pending",
        summary: "Suggest edits",
        ownerEmail: "owner@example.com",
        orgId: null,
        visibility: "private",
        createdAt: "now",
        updatedAt: "now",
        metadata: null,
        operations: [operation],
      },
      operations: [operation],
      access,
      ctx: {},
      transaction: tx,
      coordination,
    });
    expect(
      writes.some((sql) => /^insert into "?document_versions"?/i.test(sql)),
    ).toBe(true);
    expect(
      writes.some((sql) =>
        sql.startsWith(
          "UPDATE documents SET content = ?, body_revision = ?, collab_body_revision = COALESCE(?, collab_body_revision)",
        ),
      ),
    ).toBe(true);
    expect(coordination.ydoc.persist).toHaveBeenCalledWith(tx, "After");
    expect(coordination.sync.persist).toHaveBeenCalledWith(tx);
    expect(
      yDocToProsemirrorJSON(coordination.ydoc.doc, "default"),
    ).toMatchObject({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "After" }],
        },
      ],
    });
  });

  it("reconciles a system database Page's primary Blocks identity in the acceptance transaction", async () => {
    lockPrimaryBlocksFields.mockResolvedValue([
      { propertyId: "blocks-primary", ownerEmail: "owner@example.com" },
    ]);
    const tx = {
      execute: vi.fn(async (query: string | { sql: string }) => {
        const sql = typeof query === "string" ? query : query.sql;
        if (sql.startsWith("SELECT id,title")) {
          return {
            rows: [
              {
                id: "doc-1",
                title: "Page",
                content: "Before",
                body_revision: 0,
                owner_email: "owner@example.com",
                updated_at: "rev-1",
                source_mode: null,
                source_kind: null,
                source_path: null,
                trashed_at: null,
              },
            ],
          };
        }
        return { rows: [], rowsAffected: 1 };
      }),
    };
    const coordination = decisionCoordination();
    await contentDocumentSuggestionAdapter.apply({
      resourceType: "document",
      resourceId: "doc-1",
      suggestion: {
        id: "suggestion-1",
        revision: 1,
        resourceType: "document",
        resourceId: "doc-1",
        adapterKind: contentDocumentSuggestionAdapter.kind,
        adapterVersion: 1,
        threadId: "thread-1",
        authorEmail: "commenter@example.com",
        actorKind: "human",
        baseRevision: "rev-1",
        status: "pending",
        summary: "Suggest edits",
        ownerEmail: "owner@example.com",
        orgId: null,
        visibility: "private",
        createdAt: "now",
        updatedAt: "now",
        metadata: null,
        operations: [operation],
      },
      operations: [operation],
      access,
      ctx: {},
      transaction: tx,
      coordination,
    });
    expect(lockPrimaryBlocksFields).toHaveBeenCalledWith(
      expect.objectContaining({ select: expect.any(Function) }),
      "doc-1",
      { heldMembershipIds: new Set() },
    );
    const identityTx = lockPrimaryBlocksFields.mock.calls[0]![0];
    expect(persistBlocksFieldIdentity).toHaveBeenCalledWith({
      db: identityTx,
      ownerEmail: "owner@example.com",
      documentId: "doc-1",
      propertyId: "blocks-primary",
      previousMarkdown: "Before",
      markdown: "After",
      now: expect.any(String),
    });
    expect(persistBlocksFieldIdentity.mock.invocationCallOrder[0]).toBeLessThan(
      coordination.ydoc.persist.mock.invocationCallOrder[0]!,
    );
  });

  it("reports an honest stale outcome before writing a version", async () => {
    const tx = {
      execute: vi.fn(async (query: string | { sql: string }) => {
        const sql = typeof query === "string" ? query : query.sql;
        if (sql.startsWith("SELECT id,title")) {
          return {
            rows: [
              {
                id: "doc-1",
                title: "Page",
                content: "Newer",
                body_revision: 1,
                owner_email: "owner@example.com",
                updated_at: "rev-2",
              },
            ],
          };
        }
        return { rows: [], rowsAffected: 0 };
      }),
    };
    const coordination = decisionCoordination();
    await expect(
      contentDocumentSuggestionAdapter.apply({
        resourceType: "document",
        resourceId: "doc-1",
        suggestion: {
          id: "suggestion-1",
          revision: 1,
          resourceType: "document",
          resourceId: "doc-1",
          adapterKind: contentDocumentSuggestionAdapter.kind,
          adapterVersion: 1,
          threadId: "thread-1",
          authorEmail: null,
          actorKind: "agent",
          baseRevision: "rev-1",
          status: "pending",
          summary: "Suggest edits",
          ownerEmail: null,
          orgId: null,
          visibility: "private",
          createdAt: "now",
          updatedAt: "now",
          metadata: null,
          operations: [operation],
        },
        operations: [operation],
        access,
        ctx: {},
        transaction: tx,
        coordination,
      }),
    ).rejects.toMatchObject({ name: "SuggestionStaleError" });
    const statements = tx.execute.mock.calls.map(([query]) =>
      typeof query === "string" ? query : query.sql,
    );
    expect(statements.filter((sql) => !/^\s*SELECT\b/i.test(sql))).toEqual([]);
  });
});

describe("applyMarkdownSuggestionOperation", () => {
  function change(before: string, from: number, to: number, inserted: string) {
    return {
      ...operation,
      before: { markdown: before, changedText: before.slice(from, to) },
      after: {
        markdown: before.slice(0, from) + inserted + before.slice(to),
        changedText: inserted,
      },
      anchor: {
        from,
        to,
        prefix: before.slice(Math.max(0, from - 32), from),
        suffix: before.slice(to, to + 32),
      },
    };
  }

  const contextualOperation = {
    ...operation,
    before: { markdown: "Alpha old Omega", changedText: "old" },
    after: { markdown: "Alpha new Omega", changedText: "new" },
    anchor: { from: 6, to: 9, prefix: "Alpha ", suffix: " Omega" },
  };

  it.each([false, true])(
    "retains exact saved proposals after surrounding acceptances, reverse=%s",
    (reverse) => {
      const saved =
        "This reads better compared to the original.\nEditors publish carefully.\nFinal sentence.";
      const surrounding = change(
        saved,
        0,
        71,
        "This reads more clearly than the original.\u00a0Indeed.\nEditors publish carefully.\nAlso:\u00a0",
      );
      const addition = change(
        saved,
        86,
        86,
        "\u00a0Added words\u00a0revised\u00a0finally.",
      );
      let current = saved;
      for (const edit of reverse
        ? [addition, surrounding]
        : [surrounding, addition]) {
        const result = applyMarkdownSuggestionOperation(current, edit);
        expect(result).not.toBeNull();
        current = result!;
      }
      expect(current).toBe(
        "This reads more clearly than the original.\u00a0Indeed.\nEditors publish carefully.\nAlso:\u00a0Final sentence.\u00a0Added words\u00a0revised\u00a0finally.",
      );
      expect(
        applyMarkdownSuggestionOperation(
          current,
          change(saved, 52, 59, "review"),
        ),
      ).toBe(current.replace("publish", "review"));
      expect(
        applyMarkdownSuggestionOperation(
          current,
          change(saved, 44, 44, "Review note.\u00a0"),
        ),
      ).toBe(current.replace("Editors", "Review note.\u00a0Editors"));
      const remaining = [
        change(saved, 52, 59, "review"),
        change(saved, 44, 44, "Review note.\u00a0"),
      ];
      for (const edit of reverse ? remaining.reverse() : remaining) {
        const result = applyMarkdownSuggestionOperation(current, edit);
        expect(result).not.toBeNull();
        current = result!;
      }
      expect(current).toBe(
        "This reads more clearly than the original.\u00a0Indeed.\nReview note.\u00a0Editors review carefully.\nAlso:\u00a0Final sentence.\u00a0Added words\u00a0revised\u00a0finally.",
      );
    },
  );

  it("applies an independent edit after unrelated canonical changes", () => {
    expect(
      applyMarkdownSuggestionOperation(
        "Intro\nAlpha old Omega\nOutro",
        contextualOperation,
      ),
    ).toBe("Intro\nAlpha new Omega\nOutro");
  });

  it("applies a suggestion saved as the whole page only to that page", () => {
    const wholePage = {
      ...operation,
      before: { markdown: "Alpha beta", changedText: "Alpha beta" },
      after: { markdown: "Alpha BETA", changedText: "Alpha BETA" },
      anchor: null,
    };
    expect(applyMarkdownSuggestionOperation("Alpha beta", wholePage)).toBe(
      "Alpha BETA",
    );
    expect(
      applyMarkdownSuggestionOperation("ALPHA beta", wholePage),
    ).toBeNull();
  });

  it("refuses an ambiguous or changed anchor", () => {
    expect(
      applyMarkdownSuggestionOperation(
        "Alpha old Omega and Alpha old Omega",
        contextualOperation,
      ),
    ).toBeNull();
    expect(
      applyMarkdownSuggestionOperation(
        "Alpha changed Omega",
        contextualOperation,
      ),
    ).toBeNull();
  });

  it.each([false, true])(
    "accepts neighboring independent edits in either order (reverse: %s)",
    (reverse) => {
      const before =
        "Alpha Beta Gamma. Added words.\nThe team will publish on Monday.\nThird paragraph stays unchanged.";
      const first = change(before, 0, 5, "First");
      const end = before.indexOf("\n");
      const next = change(before, end, end, " Next.");
      const ordered = reverse ? [next, first] : [first, next];
      const intermediate = applyMarkdownSuggestionOperation(
        before,
        ordered[0]!,
      );
      expect(intermediate).not.toBeNull();
      expect(applyMarkdownSuggestionOperation(intermediate!, ordered[1]!)).toBe(
        before.replace("Alpha", "First").replace("words.", "words. Next."),
      );
    },
  );

  it.each(["A", "A much longer opening"])(
    "maps replacement and insertion offsets after a length shift: %s",
    (opening) => {
      const before = "Alpha Beta Gamma. Final line.";
      const current = before.replace("Alpha", opening);
      expect(
        applyMarkdownSuggestionOperation(
          current,
          change(before, 6, 10, "Second"),
        ),
      ).toBe(`${opening} Second Gamma. Final line.`);
      expect(
        applyMarkdownSuggestionOperation(
          current,
          change(before, 17, 17, " Next."),
        ),
      ).toBe(`${opening} Beta Gamma. Next. Final line.`);
    },
  );

  it("preserves newer text on both sides when an exact context still matches", () => {
    const before = "Alpha old Omega";
    expect(
      applyMarkdownSuggestionOperation(
        `Intro\n${before}\nOutro`,
        change(before, 6, 9, "new"),
      ),
    ).toBe("Intro\nAlpha new Omega\nOutro");
  });

  it("refuses changed targets, intersecting edits, and competing insertions", () => {
    const before = "Alpha Beta Gamma.";
    expect(
      applyMarkdownSuggestionOperation(
        "Alpha Better Gamma.",
        change(before, 6, 10, "Second"),
      ),
    ).toBeNull();
    expect(
      applyMarkdownSuggestionOperation(
        "Alpha Better Gamma.",
        change(before, 8, 12, "replacement"),
      ),
    ).toBeNull();
    expect(
      applyMarkdownSuggestionOperation(
        "Alpha New Beta Gamma.",
        change(before, 6, 6, "Other "),
      ),
    ).toBeNull();
  });

  it("refuses ambiguous repeated text when the canonical deletion can slide", () => {
    const before = "xabababZ";
    for (const from of [1, 3, 5]) {
      expect(
        applyMarkdownSuggestionOperation(
          "xababZ",
          change(before, from, from + 2, "new"),
        ),
      ).toBeNull();
    }
  });

  it("keeps changes surrounding an unmatched target as an explicit conflict", () => {
    const before = "Alpha Beta Gamma.";
    expect(
      applyMarkdownSuggestionOperation(
        "First Beta Last.",
        change(before, 6, 10, "Second"),
      ),
    ).toBeNull();
  });

  it("rejects a payload whose changed text and anchor do not describe its snapshot", () => {
    const malformed = change("Alpha Beta Gamma.", 6, 10, "Second");
    malformed.anchor.from = 0;
    expect(
      applyMarkdownSuggestionOperation("First Beta Gamma.", malformed),
    ).toBeNull();
  });
});

describe("accepting into the live copy", () => {
  const stored = "The lazy dog sleeps.\nSecond paragraph.";
  function replaceWord(markdown: string, word: string, replacement: string) {
    const from = markdown.indexOf(word);
    const to = from + word.length;
    return {
      ...operation,
      before: { markdown, changedText: word },
      after: {
        markdown: markdown.slice(0, from) + replacement + markdown.slice(to),
        changedText: replacement,
      },
      anchor: {
        from,
        to,
        prefix: markdown.slice(Math.max(0, from - 32), from),
        suffix: markdown.slice(to, to + 32),
      },
    };
  }
  function liveCopy(markdown: string) {
    const doc = new Y.Doc();
    prosemirrorJSONToYXmlFragment(
      createContentEditorStructuralSchema(),
      nfmToDoc(markdown),
      doc.getXmlFragment("default"),
    );
    return { doc };
  }
  function liveMarkdown(doc: Y.Doc) {
    return docToNfm(
      yDocToProsemirrorJSON(doc, "default") as Parameters<typeof docToNfm>[0],
    );
  }
  /** Where a browser holding `doc` shows `words`, as it sends it. */
  function placementOf(doc: Y.Doc, words: string) {
    const browser = new Y.Doc();
    Y.applyUpdate(browser, Y.encodeStateAsUpdate(doc));
    const fragment = browser.getXmlFragment("default");
    const { doc: page, mapping } = initProseMirrorDoc(
      fragment,
      createContentEditorStructuralSchema(),
    );
    let range: { from: number; to: number } | null = null;
    page.descendants((node, position) => {
      const index = node.isText ? node.text!.indexOf(words) : -1;
      if (!range && index >= 0)
        range = { from: position + index, to: position + index + words.length };
    });
    return suggestionPlacementForRange(
      { doc: browser, type: fragment, mapping },
      range!,
    );
  }
  function pageTransaction(savedVersions: string[] = []) {
    const writes: Array<{ sql: string; args?: unknown[] }> = [];
    const tx = {
      execute: vi.fn(
        async (query: string | { sql: string; args?: unknown[] }) => {
          const sql = typeof query === "string" ? query : query.sql;
          writes.push(typeof query === "string" ? { sql } : query);
          if (sql.startsWith("SELECT id,title")) {
            return {
              rows: [
                {
                  id: "doc-1",
                  title: "Page",
                  content: stored,
                  body_revision: 0,
                  owner_email: "owner@example.com",
                  updated_at: "rev-1",
                  source_mode: null,
                  source_kind: null,
                  source_path: null,
                  trashed_at: null,
                },
              ],
            };
          }
          if (sql.startsWith("SELECT id FROM content_database_items")) {
            return { rows: [] };
          }
          if (sql.startsWith("SELECT content FROM document_versions")) {
            return {
              rows: savedVersions.map((content) => ({ content })),
            };
          }
          return { rows: [], rowsAffected: 1 };
        },
      ),
    };
    const bodyWrite = () =>
      writes.find((write) =>
        write.sql.startsWith("UPDATE documents SET content = ?"),
      );
    const storedBody = () => bodyWrite()?.args?.[0];
    /** The body revision the write says the live copy holds, if any. */
    const collabRevision = () => bodyWrite()?.args?.[2];
    return { tx, storedBody, collabRevision };
  }
  function acceptContext(
    accepted: ReturnType<typeof replaceWord>,
    id: string,
    tx: unknown,
    coordination: ReturnType<typeof decisionCoordination>,
    placement?: unknown,
  ) {
    return {
      resourceType: "document",
      resourceId: "doc-1",
      suggestion: {
        id,
        revision: 1,
        resourceType: "document",
        resourceId: "doc-1",
        adapterKind: contentDocumentSuggestionAdapter.kind,
        adapterVersion: 1,
        threadId: `thread-${id}`,
        authorEmail: "commenter@example.com",
        actorKind: "human" as const,
        baseRevision: "rev-1",
        status: "pending" as const,
        summary: "Suggest edits",
        ownerEmail: "owner@example.com",
        orgId: null,
        visibility: "private" as const,
        createdAt: "now",
        updatedAt: "now",
        metadata: null,
        operations: [accepted],
      },
      operations: [accepted],
      access: { ...access, resource: { ...access.resource, content: stored } },
      ctx: {},
      transaction: tx,
      coordination,
      placement,
    };
  }

  it("keeps typing in the live copy when the adapter accepts", async () => {
    const { tx, storedBody, collabRevision } = pageTransaction();
    const coordination = decisionCoordination();
    coordination.ydoc.doc = liveCopy(
      "The lazy dog sleeps.\nSecond paragraph. Typed just now.",
    ).doc;
    await contentDocumentSuggestionAdapter.apply(
      acceptContext(
        replaceWord(stored, "lazy", "sleepy"),
        "suggestion-1",
        tx,
        coordination,
      ),
    );
    const live = "The sleepy dog sleeps.\nSecond paragraph. Typed just now.";
    expect(liveMarkdown(coordination.ydoc.doc)).toBe(live);
    expect(coordination.ydoc.persist).toHaveBeenCalledWith(tx, live);
    expect(storedBody()).toBe("The sleepy dog sleeps.\nSecond paragraph.");
    // The typing isn't saved yet, so the live copy doesn't hold this body.
    expect(collabRevision()).toBeNull();
  });

  it("lands each member of a group where the editor showed it", async () => {
    const { tx, storedBody } = pageTransaction();
    const coordination = {
      ...decisionCoordination(),
      deferPersistence: true,
    };
    // Typed into both paragraphs since the Page was last saved.
    coordination.ydoc.doc = liveCopy(
      "The very lazy dog sleeps.\nSecond paragraph. Typed.",
    ).doc;
    const lazy = placementOf(coordination.ydoc.doc, "lazy");
    const second = placementOf(coordination.ydoc.doc, "Second");
    await contentDocumentSuggestionAdapter.apply(
      acceptContext(
        replaceWord(stored, "lazy", "sleepy"),
        "suggestion-1",
        tx,
        coordination,
        lazy,
      ),
    );
    await contentDocumentSuggestionAdapter.apply(
      acceptContext(
        replaceWord(stored, "Second", "Next"),
        "suggestion-2",
        tx,
        coordination,
        second,
      ),
    );
    expect(storedBody()).toBeUndefined();
    await contentDocumentSuggestionAdapter.finalizeProposalDecision!({
      resourceType: "document",
      resourceId: "doc-1",
      transaction: tx,
      coordination,
    });
    const live = "The very sleepy dog sleeps.\nNext paragraph. Typed.";
    expect(liveMarkdown(coordination.ydoc.doc)).toBe(live);
    expect(coordination.ydoc.persist).toHaveBeenCalledWith(tx, live);
    expect(storedBody()).toBe("The sleepy dog sleeps.\nNext paragraph.");
  });

  it("refuses an accept whose paragraph was edited live, without a placement", async () => {
    present.mockResolvedValueOnce([
      { clientId: 7, state: "{}", lastSeen: Date.now() },
    ]);
    const { tx, storedBody } = pageTransaction();
    const coordination = decisionCoordination();
    coordination.ydoc.doc = liveCopy(
      "The very lazy dog sleeps.\nSecond paragraph.",
    ).doc;
    await expect(
      contentDocumentSuggestionAdapter.apply(
        acceptContext(
          replaceWord(stored, "lazy", "sleepy"),
          "suggestion-1",
          tx,
          coordination,
        ),
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });
    // A serverless pool's one connection is this transaction's.
    expect(present).toHaveBeenCalledWith(tx, "doc-1");
    expect(storedBody()).toBeUndefined();
    expect(coordination.ydoc.persist).not.toHaveBeenCalled();
  });

  it("refuses an accept with a placement over edited words even without presence", async () => {
    // The click came from an open editor, whatever presence says.
    const { tx, storedBody } = pageTransaction();
    const coordination = decisionCoordination();
    coordination.ydoc.doc = liveCopy(stored).doc;
    const lazy = placementOf(coordination.ydoc.doc, "lazy");
    const paragraph = coordination.ydoc.doc
      .getXmlFragment("default")
      .get(0) as Y.XmlElement;
    const text = paragraph.get(0) as Y.XmlText;
    coordination.ydoc.doc.transact(() => {
      text.delete(4, 4);
      text.insert(4, "idle");
    });
    await expect(
      contentDocumentSuggestionAdapter.apply(
        acceptContext(
          replaceWord(stored, "lazy", "sleepy"),
          "suggestion-1",
          tx,
          coordination,
          lazy,
        ),
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });
    expect(liveMarkdown(coordination.ydoc.doc)).toBe(
      "The idle dog sleeps.\nSecond paragraph.",
    );
    expect(storedBody()).toBeUndefined();
  });

  it("brings a live copy behind a save to the accepted Page when nobody has it open", async () => {
    // The agent's own presence after its save isn't a person typing.
    present.mockResolvedValueOnce([
      { clientId: AGENT_CLIENT_ID, state: "{}", lastSeen: Date.now() },
    ]);
    const { tx, storedBody, collabRevision } = pageTransaction([
      stored,
      "The very lazy dog sleeps.\nSecond paragraph.",
    ]);
    const coordination = decisionCoordination();
    coordination.ydoc.doc = liveCopy(
      "The very lazy dog sleeps.\nSecond paragraph.",
    ).doc;
    await contentDocumentSuggestionAdapter.apply(
      acceptContext(
        replaceWord(stored, "lazy", "sleepy"),
        "suggestion-1",
        tx,
        coordination,
      ),
    );
    const accepted = "The sleepy dog sleeps.\nSecond paragraph.";
    expect(present).toHaveBeenCalledWith(tx, "doc-1");
    expect(liveMarkdown(coordination.ydoc.doc)).toBe(accepted);
    expect(storedBody()).toBe(accepted);
    expect(collabRevision()).toBe(1);
  });

  it("refuses an unplaced accept over unsaved typing when nobody shows as present", async () => {
    const { tx, storedBody } = pageTransaction([stored]);
    const coordination = decisionCoordination();
    const typed = "The very lazy dog sleeps.\nSecond paragraph. Unsaved.";
    coordination.ydoc.doc = liveCopy(typed).doc;
    await expect(
      contentDocumentSuggestionAdapter.apply(
        acceptContext(
          replaceWord(stored, "lazy", "sleepy"),
          "suggestion-1",
          tx,
          coordination,
        ),
      ),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "suggestion_conflict",
    });
    expect(liveMarkdown(coordination.ydoc.doc)).toBe(typed);
    expect(storedBody()).toBeUndefined();
    expect(coordination.ydoc.persist).not.toHaveBeenCalled();
  });

  it("won't take back an Accept over unsaved typing when nobody shows as present", async () => {
    const { tx, storedBody } = pageTransaction([stored]);
    const coordination = decisionCoordination();
    const typed = "The very lazy dog sleeps.\nSecond paragraph. Unsaved.";
    coordination.ydoc.doc = liveCopy(typed).doc;
    await expect(
      contentDocumentSuggestionAdapter.apply({
        ...acceptContext(
          replaceWord(stored, "lazy", "sleepy"),
          "suggestion-1",
          tx,
          coordination,
        ),
        reopening: true,
      }),
    ).rejects.toMatchObject({ name: "SuggestionStaleError" });
    expect(liveMarkdown(coordination.ydoc.doc)).toBe(typed);
    expect(storedBody()).toBeUndefined();
  });
});
