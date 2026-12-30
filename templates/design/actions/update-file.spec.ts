// oracle-change: update-file no longer returns a skipped-checkpoint field, because a checkpoint can no longer be skipped for size
import { isActionContractError } from "@agent-native/core/action";
import { runWithRequestContext } from "@agent-native/core/server/request-context";
import { and, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

const collabDocs = vi.hoisted(() => ({
  docs: new Map<string, unknown>(),
  mutationSources: [] as Array<string | undefined>,
}));

function getOrCreateDoc(docId: string): InstanceType<typeof Y.Doc> {
  let doc = collabDocs.docs.get(docId) as
    | InstanceType<typeof Y.Doc>
    | undefined;
  if (!doc) {
    doc = new Y.Doc();
    collabDocs.docs.set(docId, doc);
  }
  return doc;
}

function applyTextDiff(doc: InstanceType<typeof Y.Doc>, newText: string): void {
  const ytext = doc.getText("content");
  const oldText = ytext.toString();
  if (oldText === newText) return;
  let start = 0;
  const maxStart = Math.min(oldText.length, newText.length);
  while (start < maxStart && oldText[start] === newText[start]) start++;
  let endOld = oldText.length;
  let endNew = newText.length;
  while (
    endOld > start &&
    endNew > start &&
    oldText[endOld - 1] === newText[endNew - 1]
  ) {
    endOld--;
    endNew--;
  }
  doc.transact(() => {
    if (endOld > start) ytext.delete(start, endOld - start);
    if (endNew > start) ytext.insert(start, newText.slice(start, endNew));
  }, "server");
}

vi.mock("@agent-native/core/collab", () => ({
  CollabBaseVersionConflictError: class CollabBaseVersionConflictError extends Error {},
  hasCollabState: async (docId: string) => collabDocs.docs.has(docId),
  getText: async (docId: string) =>
    getOrCreateDoc(docId).getText("content").toString(),
  applyText: async (docId: string, newText: string) => {
    const doc = getOrCreateDoc(docId);
    applyTextDiff(doc, newText);
    return doc.getText("content").toString();
  },
  seedFromText: async (docId: string, text: string) => {
    if (collabDocs.docs.has(docId)) return;
    getOrCreateDoc(docId).getText("content").insert(0, text);
  },
  applyTextToYDoc: (
    doc: InstanceType<typeof Y.Doc>,
    _fieldName: string,
    text: string,
  ) => applyTextDiff(doc, text),
  withPreparedYDocMutation: async (
    docId: string,
    requestSource: string | undefined,
    run: (lease: {
      doc: InstanceType<typeof Y.Doc>;
      baseVersion: number | null;
      persist: (_tx: unknown, text: string) => Promise<void>;
    }) => Promise<unknown>,
  ) => {
    collabDocs.mutationSources.push(requestSource);
    const base = collabDocs.docs.get(docId) as
      | InstanceType<typeof Y.Doc>
      | undefined;
    const doc = new Y.Doc();
    if (base) Y.applyUpdate(doc, Y.encodeStateAsUpdate(base));
    let persisted = false;
    try {
      const result = await run({
        doc,
        baseVersion: base ? 0 : null,
        persist: async (_tx, _text) => {
          collabDocs.docs.set(docId, doc);
          persisted = true;
        },
      });
      if (!persisted) doc.destroy();
      return result;
    } catch (error) {
      doc.destroy();
      throw error;
    }
  },
}));

vi.mock("@agent-native/core/sharing", () => ({
  assertAccess: vi.fn().mockResolvedValue({ role: "editor", resource: {} }),
  resolveAccess: vi.fn().mockResolvedValue({
    role: "editor",
    resource: { data: JSON.stringify({ sourceType: "inline" }) },
  }),
  accessFilter: vi.fn().mockReturnValue(undefined),
}));

const snapshotDesignBeforeAgentEditMock = vi.hoisted(() =>
  vi.fn(async () => null as unknown),
);
vi.mock("../server/lib/screen-frame-type-store.js", () => ({
  persistScreenFrameType: vi.fn().mockResolvedValue(undefined),
  readDesignDataForUpdate: vi.fn(async () => lockedDesignData.value),
  serializeFrameTypeChange: vi.fn(() => '{"frameTypeChanged":true}'),
}));

vi.mock("../server/lib/design-versions.js", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("../server/lib/design-versions.js")
  >()),
  snapshotDesignBeforeAgentEdit: snapshotDesignBeforeAgentEditMock,
}));

interface FileRow {
  id: string;
  designId: string;
  filename: string;
  fileType: string;
  content: string;
  createdAt: string | null;
  updatedAt: string | null;
}

const designFilesStore = vi.hoisted(() => ({
  rows: new Map<string, FileRow>(),
}));
const lockedDesignData = vi.hoisted(() => ({
  value: {} as Record<string, unknown>,
}));
const designsStore = vi.hoisted(() => ({
  updatedAt: new Map<string, string>(),
  data: new Map<string, unknown>(),
}));

const FILE_ID = "file_mirror_1";
const DESIGN_ID = "design_1";

function seedFile(content: string, updatedAt = "2026-07-06T00:00:00.000Z") {
  designFilesStore.rows.set(FILE_ID, {
    id: FILE_ID,
    designId: DESIGN_ID,
    filename: "index.html",
    fileType: "html",
    content,
    createdAt: updatedAt,
    updatedAt,
  });
}

type Predicate = ReturnType<typeof eq> | ReturnType<typeof and> | undefined;

function matchesDesignFile(row: FileRow, predicate: Predicate): boolean {
  if (!predicate) return true;
  const equalities: Array<{ column: string; value: unknown }> = [];
  const seen = new WeakSet<object>();
  const visit = (value: unknown) => {
    if (!value || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    const record = value as Record<string, unknown>;
    const chunks = record.queryChunks;
    if (Array.isArray(chunks)) {
      for (let index = 0; index < chunks.length; index += 1) {
        const candidate = chunks[index];
        if (
          candidate &&
          typeof candidate === "object" &&
          "name" in candidate &&
          typeof candidate.name === "string"
        ) {
          const boundValue = chunks
            .slice(index + 1)
            .find(
              (entry) =>
                typeof entry === "string" ||
                typeof entry === "number" ||
                typeof entry === "boolean",
            );
          if (boundValue !== undefined) {
            equalities.push({ column: candidate.name, value: boundValue });
          }
        }
        visit(chunks[index]);
      }
      return;
    }
    for (const child of Object.values(record)) visit(child);
  };
  visit(predicate);
  return equalities.every(({ column, value }) => {
    if (column === "id") return row.id === value;
    if (column === "designId") return row.designId === value;
    if (column === "filename") return row.filename === value;
    return true;
  });
}

vi.mock("../server/db/index.js", () => {
  const schema = {
    designFiles: {
      id: { name: "id" },
      designId: { name: "designId" },
      filename: { name: "filename" },
      fileType: { name: "fileType" },
      content: { name: "content" },
      createdAt: { name: "createdAt" },
      updatedAt: { name: "updatedAt" },
    },
    designs: { id: { name: "id" }, updatedAt: { name: "updatedAt" } },
    designShares: {},
  };
  const fileWhereBuilder = (predicate: Predicate) => {
    const rows = [...designFilesStore.rows.values()].filter((row) =>
      matchesDesignFile(row, predicate),
    );
    return Object.assign(Promise.resolve(rows), {
      limit: (n: number) => Promise.resolve(rows.slice(0, n)),
    });
  };
  const db = {
    execute: async () => ({ rows: [], rowsAffected: 1 }),
    transaction: async (callback: (tx: typeof db) => Promise<unknown>) =>
      callback(db),
    select: (_projection: unknown) => ({
      from: (table: unknown) => ({
        where: (predicate: Predicate) => {
          if (table === schema.designs) {
            return Object.assign(Promise.resolve([]), {
              limit: (n: number) => Promise.resolve([]),
            });
          }
          return fileWhereBuilder(predicate);
        },
        innerJoin: (_joined: unknown, _on: unknown) => ({
          where: fileWhereBuilder,
        }),
      }),
    }),
    insert: (_table: unknown) => ({ values: async () => undefined }),
    update: (table: unknown) => ({
      set: (values: Record<string, unknown>) => ({
        where: (predicate: Predicate) => {
          if (table === schema.designFiles) {
            for (const row of designFilesStore.rows.values()) {
              if (matchesDesignFile(row, predicate)) Object.assign(row, values);
            }
          } else if (table === schema.designs) {
            designsStore.updatedAt.set(
              DESIGN_ID,
              (values as { updatedAt?: string }).updatedAt ?? "",
            );
            if ("data" in values) designsStore.data.set(DESIGN_ID, values.data);
          }
          return Promise.resolve({ rowsAffected: 1 });
        },
      }),
    }),
  };
  return { getDb: () => db, schema };
});

import { hasCollabState, applyText } from "@agent-native/core/collab";
import { assertAccess } from "@agent-native/core/sharing";

import {
  persistScreenFrameType,
  readDesignDataForUpdate,
  serializeFrameTypeChange,
} from "../server/lib/screen-frame-type-store.js";
import { designOutputWriteReceipt } from "../shared/generation-output-receipt.js";
import { createHubSpotEmailHtml } from "../shared/hubspot-email.js";
import {
  sourceContentHash,
  sourceContentPatch,
} from "../shared/source-workspace.js";
import updateFileAction from "./update-file.js";

async function rejectionFrom(run: () => Promise<unknown>): Promise<unknown> {
  try {
    await run();
  } catch (error) {
    return error;
  }
  throw new Error("Expected run to reject");
}

function buildDoc(bodyExtra = ""): string {
  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<title>Doc</title>
</head>
<body>
<div data-agent-native-node-id="an-node-1">${bodyExtra}Hello</div>
</body>
</html>`;
}

beforeEach(() => {
  collabDocs.docs.clear();
  designFilesStore.rows.clear();
  designsStore.updatedAt.clear();
  designsStore.data.clear();
  snapshotDesignBeforeAgentEditMock.mockReset();
  snapshotDesignBeforeAgentEditMock.mockResolvedValue(null);
  seedFile(buildDoc());
});

describe("update-file: expectedVersionHash / syncCollab regression baseline", () => {
  const widgetWriteContext = {
    caller: "mcp-widget-write" as const,
    mcpDirectoryWidgetWrite: {
      appId: "design",
      resourceIds: { designId: DESIGN_ID },
      actionNames: ["update-file"],
    },
  };

  it("rejects malformed managed-style HTML before SQL or collab mutation", async () => {
    const before = buildDoc();
    const malformed = before.replace(
      "</head>",
      'data-agent-native-breakpoints">@media (max-width: 1279px) { [data-agent-native-node-id="an-node-1"] { color: red; } }</style></head>',
    );

    await expect(
      updateFileAction.run({
        id: FILE_ID,
        content: malformed,
        syncCollab: true,
        expectedVersionHash: sourceContentHash(before),
      } as never),
    ).rejects.toThrow(/DESIGN_HTML_INTEGRITY/);

    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(before);
    expect(await hasCollabState(FILE_ID)).toBe(false);
  });

  it("preserves a URL-backed screen across a rejected route-plus-subtree write and reload", async () => {
    const routeUrl = "http://localhost:8210/dashboard";
    const corruptingWrite =
      `${routeUrl}<section data-agent-native-node-id="group">` +
      "<p>Nested layer</p></section>";
    seedFile(routeUrl);

    await expect(
      updateFileAction.run({
        id: FILE_ID,
        content: corruptingWrite,
        syncCollab: true,
        expectedVersionHash: sourceContentHash(routeUrl),
      } as never),
    ).rejects.toThrow(/DESIGN_HTML_INTEGRITY/);

    const reloadedContent = designFilesStore.rows.get(FILE_ID)!.content;
    expect(reloadedContent).toBe(routeUrl);
    expect(reloadedContent).not.toContain("data-agent-native-node-id");
    expect(await hasCollabState(FILE_ID)).toBe(false);
  });

  it("1. no expectedVersionHash provided at all: content write proceeds exactly as before", async () => {
    const next = buildDoc(" changed-");
    const result = await updateFileAction.run({
      id: FILE_ID,
      content: next,
      // expectedVersionHash intentionally omitted.
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(next);
    expect(await hasCollabState(FILE_ID)).toBe(true);
  });

  it("requires expectedVersionHash for widget content writes", async () => {
    const before = buildDoc();
    const next = buildDoc(" widget-edit-");

    await expect(
      updateFileAction.run(
        { id: FILE_ID, content: next } as never,
        widgetWriteContext as never,
      ),
    ).rejects.toMatchObject({
      errorCode: "mcp_widget_expected_version_required",
      statusCode: 400,
    });

    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(before);
    expect(await hasCollabState(FILE_ID)).toBe(false);
  });

  it("returns not found for a file outside the widget design before reading its row", async () => {
    designFilesStore.rows.set("foreign-file", {
      ...designFilesStore.rows.get(FILE_ID)!,
      id: "foreign-file",
      designId: "design-outside-scope",
    });

    await expect(
      updateFileAction.run(
        { id: "foreign-file", filename: "changed.html" } as never,
        widgetWriteContext as never,
      ),
    ).rejects.toMatchObject({ statusCode: 404 });

    expect(designFilesStore.rows.get("foreign-file")!.filename).toBe(
      "index.html",
    );
  });

  it("writes widget content normally when its current expectedVersionHash is provided", async () => {
    const before = buildDoc();
    const next = buildDoc(" widget-edit-");

    const result = await updateFileAction.run(
      {
        id: FILE_ID,
        content: next,
        expectedVersionHash: sourceContentHash(before),
      } as never,
      widgetWriteContext as never,
    );

    expect(result).toEqual({
      id: FILE_ID,
      designId: DESIGN_ID,
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(next);
    expect(await hasCollabState(FILE_ID)).toBe(true);
  });

  it("rejects syncCollab:false for widget content writes instead of reporting a skipped stale mirror as success", async () => {
    const original = buildDoc();
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    designFilesStore.rows.get(FILE_ID)!.content = buildDoc(" mirror-advanced-");
    const sqlContentBefore = designFilesStore.rows.get(FILE_ID)!.content;

    await expect(
      updateFileAction.run(
        {
          id: FILE_ID,
          content: buildDoc(" caller-stale-mirror-"),
          syncCollab: false,
          expectedVersionHash: sourceContentHash(original),
        } as never,
        widgetWriteContext as never,
      ),
    ).rejects.toMatchObject({
      errorCode: "mcp_widget_sync_required",
      statusCode: 400,
    });

    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(sqlContentBefore);
    expect(getOrCreateDoc(FILE_ID).getText("content").toString()).toContain(
      "live-edit-",
    );
    expect(getOrCreateDoc(FILE_ID).getText("content").toString()).not.toContain(
      "caller-stale-mirror-",
    );
  });

  it("tags the live-document update with the saving tab so its own tab can ignore the echo and peers see a human edit", async () => {
    collabDocs.mutationSources.length = 0;
    await updateFileAction.run(
      { id: FILE_ID, content: buildDoc(" tab-edit-") } as never,
      {
        requestHeaders: new Headers({ "x-request-source": "tab-abc" }),
      } as never,
    );
    expect(collabDocs.mutationSources).toEqual(["tab-abc"]);
  });

  it("keeps attributing header-less writes, such as the agent's, to the agent", async () => {
    collabDocs.mutationSources.length = 0;
    await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" agent-edit-"),
    } as never);
    expect(collabDocs.mutationSources).toEqual(["agent"]);
  });

  it("2. syncCollab:true (default) + mismatched hash: still throws, not skipped", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    const staleHash = sourceContentHash(buildDoc());

    let rejection: unknown = null;
    try {
      await updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(" caller-stale-"),
        syncCollab: true,
        expectedVersionHash: staleHash,
      } as never);
    } catch (error) {
      rejection = error;
    }
    expect((rejection as Error)?.message).toMatch(/changed since it was read/);
    expect((rejection as { statusCode?: number })?.statusCode).toBe(409);

    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(buildDoc());
  });

  it("3. syncCollab:false + mismatched hash + collab state EXISTS: returns skippedStaleMirror:true, SQL content NOT overwritten", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    designFilesStore.rows.get(FILE_ID)!.content = buildDoc(" mirror-advanced-");
    const staleHash = sourceContentHash(buildDoc());
    const sqlContentBefore = designFilesStore.rows.get(FILE_ID)!.content;

    const result = await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" caller-stale-mirror-"),
      syncCollab: false,
      expectedVersionHash: staleHash,
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      skippedStaleMirror: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 0),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(sqlContentBefore);
    expect(designFilesStore.rows.get(FILE_ID)!.content).not.toContain(
      "caller-stale-mirror-",
    );
    const liveText = getOrCreateDoc(FILE_ID).getText("content").toString();
    expect(liveText).toContain("live-edit-");
    expect(liveText).not.toContain("caller-stale-mirror-");
  });

  it("4. syncCollab:false + mismatched hash + collab state does NOT exist (SQL-only file): falls through to throw-loud behavior", async () => {
    expect(await hasCollabState(FILE_ID)).toBe(false);
    const staleHash = sourceContentHash("some completely different content");

    await expect(
      updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(" caller-stale-"),
        syncCollab: false,
        expectedVersionHash: staleHash,
      } as never),
    ).rejects.toThrow(/changed since it was read/);

    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(buildDoc());
    expect(await hasCollabState(FILE_ID)).toBe(false);
  });

  it("5. syncCollab:false + MATCHING hash: writes normally (no skip, no throw)", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    const matchingHash = sourceContentHash(
      getOrCreateDoc(FILE_ID).getText("content").toString(),
    );
    const next = buildDoc(" live-edit-plus-more-");

    const result = await updateFileAction.run({
      id: FILE_ID,
      content: next,
      syncCollab: false,
      expectedVersionHash: matchingHash,
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(next);
    const liveText = getOrCreateDoc(FILE_ID).getText("content").toString();
    expect(liveText).not.toBe(next);
  });

  it("6a. filename-only update alongside a stale-mirror-skip case: filename still applies while content is skipped", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    designFilesStore.rows.get(FILE_ID)!.content = buildDoc(" mirror-advanced-");
    const staleHash = sourceContentHash(buildDoc());
    const sqlContentBefore = designFilesStore.rows.get(FILE_ID)!.content;

    const result = await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" caller-stale-mirror-"),
      filename: "renamed.html",
      syncCollab: false,
      expectedVersionHash: staleHash,
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      skippedStaleMirror: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.filename).toBe("renamed.html");
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(sqlContentBefore);
  });

  it("6b. filename-only update (no content at all) is unaffected by the new skip logic", async () => {
    const result = await updateFileAction.run({
      id: FILE_ID,
      filename: "renamed-only.html",
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.filename).toBe(
      "renamed-only.html",
    );
    expect("skippedStaleMirror" in result).toBe(false);
  });

  it("6c. file-type-only update counts as changed output", async () => {
    const result = await updateFileAction.run({
      id: FILE_ID,
      fileType: "css",
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.fileType).toBe("css");
  });

  it("6d. unchanged file metadata does not count as changed output", async () => {
    const result = await updateFileAction.run({
      id: FILE_ID,
      filename: "index.html",
      fileType: "html",
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 0),
    });
  });

  it("6e. filename-only update alongside a would-be-throw case (syncCollab true) still throws for the whole call", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    const staleHash = sourceContentHash(buildDoc());

    await expect(
      updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(" caller-stale-"),
        filename: "should-not-apply.html",
        syncCollab: true,
        expectedVersionHash: staleHash,
      } as never),
    ).rejects.toThrow(/changed since it was read/);

    expect(designFilesStore.rows.get(FILE_ID)!.filename).toBe("index.html");
  });

  it("7. syncCollab:false + mismatched hash BUT live collab text already equals the content being written (own edit raced ahead via Yjs): writes normally, not skipped", async () => {
    const next = buildDoc(" own-edit-already-landed-via-yjs-");
    await applyText(FILE_ID, next, "content", "agent");
    const staleHash = sourceContentHash(buildDoc());

    const result = await updateFileAction.run({
      id: FILE_ID,
      content: next,
      syncCollab: false,
      expectedVersionHash: staleHash,
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 0),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(next);
  });

  it("8. syncCollab:false + mismatched hash + live text DIFFERS from content being written (genuine concurrent editor): still skipped, own-edit fast-path does not weaken the real guard", async () => {
    await applyText(
      FILE_ID,
      buildDoc(" a-different-editors-edit-"),
      "content",
      "agent",
    );
    designFilesStore.rows.get(FILE_ID)!.content = buildDoc(" mirror-advanced-");
    const staleHash = sourceContentHash(buildDoc());
    const sqlContentBefore = designFilesStore.rows.get(FILE_ID)!.content;

    const result = await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" callers-own-different-content-"),
      syncCollab: false,
      expectedVersionHash: staleHash,
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      skippedStaleMirror: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 0),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(sqlContentBefore);
  });

  it("9. delayed client updates converge after two mirror-only SQL saves", async () => {
    const server = getOrCreateDoc(FILE_ID);
    server.getText("content").insert(0, buildDoc());
    const client = new Y.Doc();
    Y.applyUpdate(client, Y.encodeStateAsUpdate(server), "remote");
    const delayed: Uint8Array[] = [];
    client.on("update", (update: Uint8Array) => delayed.push(update));

    const editOne = buildDoc(" edit-one-");
    applyTextDiff(client, editOne);
    await updateFileAction.run({
      id: FILE_ID,
      content: editOne,
      syncCollab: false,
      expectedVersionHash: sourceContentHash(buildDoc()),
    } as never);
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(editOne);
    expect(server.getText("content").toString()).toBe(buildDoc());

    const editTwo = buildDoc(" edit-one-and-two-");
    applyTextDiff(client, editTwo);
    const result = await updateFileAction.run({
      id: FILE_ID,
      content: editTwo,
      syncCollab: false,
      expectedVersionHash: sourceContentHash(editOne),
    } as never);
    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(editTwo);

    for (const update of delayed) Y.applyUpdate(server, update, "remote");
    Y.applyUpdate(client, Y.encodeStateAsUpdate(server), "remote");
    expect(server.getText("content").toString()).toBe(editTwo);
    expect(client.getText("content").toString()).toBe(editTwo);
    client.destroy();
  });

  it("10. caller matching NEITHER the mirror NOR the live text (genuinely stale writer): still skipped", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    designFilesStore.rows.get(FILE_ID)!.content = buildDoc(" mirror-advanced-");
    const sqlContentBefore = designFilesStore.rows.get(FILE_ID)!.content;
    const staleHash = sourceContentHash(buildDoc());

    const result = await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" genuinely-stale-caller-"),
      syncCollab: false,
      expectedVersionHash: staleHash,
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      skippedStaleMirror: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 0),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(sqlContentBefore);
    const liveText = getOrCreateDoc(FILE_ID).getText("content").toString();
    expect(liveText).toContain("live-edit-");
    expect(liveText).not.toContain("genuinely-stale-caller-");
  });

  it("11. mirror-tip caller preserves a divergent live document while advancing SQL", async () => {
    await applyText(
      FILE_ID,
      buildDoc(" other-editors-live-only-edit-"),
      "content",
      "agent",
    );
    const mirrorState = buildDoc(" mirror-state-");
    designFilesStore.rows.get(FILE_ID)!.content = mirrorState;

    const callerContent = buildDoc(" mirror-state-plus-mine-");
    const result = await updateFileAction.run({
      id: FILE_ID,
      content: callerContent,
      syncCollab: false,
      expectedVersionHash: sourceContentHash(mirrorState),
    } as never);

    expect(result).toEqual({
      id: FILE_ID,
      designId: "design_1",
      updated: true,
      _receipt: designOutputWriteReceipt(DESIGN_ID, 1),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(callerContent);

    expect(getOrCreateDoc(FILE_ID).getText("content").toString()).toBe(
      buildDoc(" other-editors-live-only-edit-"),
    );
  });

  it("12. versioned mirror-tip write conflicts with a divergent live document", async () => {
    await applyText(
      FILE_ID,
      buildDoc(" other-editors-live-only-edit-"),
      "content",
      "agent",
    );
    const mirrorState = buildDoc(" mirror-state-");
    designFilesStore.rows.get(FILE_ID)!.content = mirrorState;

    let rejection: unknown = null;
    try {
      await updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(" upload-based-on-mirror-state-"),
        syncCollab: false,
        expectedVersionHash: sourceContentHash(mirrorState),
        operationSource: "screen-image-upload",
        operationRevision: 1,
      } as never);
    } catch (error) {
      rejection = error;
    }

    expect((rejection as Error)?.message).toMatch(/changed since it was read/);
    expect((rejection as { statusCode?: number })?.statusCode).toBe(409);
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(mirrorState);
    expect(getOrCreateDoc(FILE_ID).getText("content").toString()).toBe(
      buildDoc(" other-editors-live-only-edit-"),
    );
  });

  it("13. delete-race after the access lookup: inner missing-file guard returns 404 (not a bare 500) so the outbox drops it", async () => {
    vi.mocked(assertAccess).mockImplementationOnce(async () => {
      designFilesStore.rows.clear();
      return { role: "editor", resource: {} } as never;
    });

    let rejection: unknown = null;
    try {
      await updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(" delete-race-"),
        syncCollab: true,
      } as never);
    } catch (error) {
      rejection = error;
    }

    expect((rejection as Error)?.message).toMatch(/file not found/i);
    expect((rejection as { statusCode?: number })?.statusCode).toBe(404);
  });
});

describe("update-file: contentPatch", () => {
  it("applies a patch to the live content it names and writes the whole document", async () => {
    await applyText(FILE_ID, buildDoc(" live-"), "content", "agent");
    const next = buildDoc(" live-patched-");

    const result = await updateFileAction.run({
      id: FILE_ID,
      contentPatch: sourceContentPatch(buildDoc(" live-"), next),
      expectedVersionHash: sourceContentHash(buildDoc(" live-")),
      operationSource: "tab-a",
      operationRevision: 1,
    } as never);

    expect(result).toMatchObject({
      updated: true,
      versionHash: sourceContentHash(next),
    });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(next);
    expect(getOrCreateDoc(FILE_ID).getText("content").toString()).toBe(next);
  });

  it("rejects a patch whose base is no longer live with a 409 and writes nothing", async () => {
    await applyText(FILE_ID, buildDoc(" someone-else-"), "content", "agent");

    const rejection = await updateFileAction
      .run({
        id: FILE_ID,
        contentPatch: sourceContentPatch(buildDoc(), buildDoc(" mine-")),
        expectedVersionHash: sourceContentHash(buildDoc()),
      } as never)
      .catch((error: unknown) => error);

    expect((rejection as { statusCode?: number }).statusCode).toBe(409);
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(buildDoc());
    expect(getOrCreateDoc(FILE_ID).getText("content").toString()).toBe(
      buildDoc(" someone-else-"),
    );
  });

  it("accepts a patch whose result is already live, as a full write of that content would", async () => {
    await applyText(FILE_ID, buildDoc(" arrived-early-"), "content", "agent");

    const result = await updateFileAction.run({
      id: FILE_ID,
      contentPatch: sourceContentPatch(buildDoc(), buildDoc(" arrived-early-")),
      expectedVersionHash: sourceContentHash(buildDoc()),
    } as never);

    expect(result).toMatchObject({ updated: true });
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(
      buildDoc(" arrived-early-"),
    );
  });

  it("rejects a patch that also disables collaboration sync", () => {
    const parsed = updateFileAction.schema.safeParse({
      id: FILE_ID,
      contentPatch: sourceContentPatch(buildDoc(), buildDoc(" mine-")),
      expectedVersionHash: sourceContentHash(buildDoc()),
      syncCollab: false,
    });

    expect(parsed.success).toBe(false);
    expect(parsed.error?.issues).toEqual([
      expect.objectContaining({ path: ["syncCollab"] }),
    ]);
  });

  it("fails loud when the patch does not rebuild its result hash", async () => {
    const patch = sourceContentPatch(buildDoc(), buildDoc(" mine-"));

    await expect(
      updateFileAction.run({
        id: FILE_ID,
        contentPatch: { ...patch, text: `${patch.text}!` },
        expectedVersionHash: sourceContentHash(buildDoc()),
      } as never),
    ).rejects.toThrow(/result hash/);
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(buildDoc());
  });
});

describe("update-file: pre-edit checkpoint", () => {
  it("captures the design version with the editor context before the write lands", async () => {
    snapshotDesignBeforeAgentEditMock.mockResolvedValue({
      id: "design-version-1",
      createdAt: "2026-09-01T00:00:00.000Z",
      label: "Before editor edit",
    });

    const result = await updateFileAction.run(
      {
        id: FILE_ID,
        content: buildDoc(" checkpoint-ok-"),
        syncCollab: true,
        expectedVersionHash: sourceContentHash(buildDoc()),
      } as never,
      { caller: "frontend", actionName: "update-file" } as never,
    );

    expect(result).toMatchObject({ id: FILE_ID, updated: true });
    expect(designFilesStore.rows.get(FILE_ID)?.content).toBe(
      buildDoc(" checkpoint-ok-"),
    );
    expect(snapshotDesignBeforeAgentEditMock).toHaveBeenCalledWith(DESIGN_ID, {
      caller: "frontend",
      actionName: "update-file",
    });
  });
});

describe("update-file: typed filename refusals", () => {
  it("rejects a filename already used by another file in the design as a typed 409 and changes no row", async () => {
    designFilesStore.rows.set("file_taken", {
      id: "file_taken",
      designId: DESIGN_ID,
      filename: "taken.html",
      fileType: "html",
      content: buildDoc(" taken "),
      createdAt: "2026-07-06T00:00:00.000Z",
      updatedAt: "2026-07-06T00:00:00.000Z",
    });
    const before = [...designFilesStore.rows.values()].map((row) => ({
      ...row,
    }));

    const error = await rejectionFrom(() =>
      updateFileAction.run({
        id: FILE_ID,
        filename: "taken.html",
      } as never),
    );

    expect(isActionContractError(error)).toBe(true);
    expect(error).toMatchObject({
      errorCode: "name_taken",
      statusCode: 409,
      details: { name: "taken.html", suggestion: "taken-2.html" },
    });
    expect((error as Error).message).not.toContain(DESIGN_ID);
    expect([...designFilesStore.rows.values()]).toEqual(before);
  });

  it("rejects a path-traversal filename as a typed 400 before reading or writing any row", async () => {
    const before = [...designFilesStore.rows.values()].map((row) => ({
      ...row,
    }));

    const error = await rejectionFrom(() =>
      updateFileAction.run({
        id: FILE_ID,
        filename: "../escape.html",
      } as never),
    );

    expect(isActionContractError(error)).toBe(true);
    expect(error).toMatchObject({
      errorCode: "invalid_filename",
      statusCode: 400,
      message: "Invalid filename: path traversal not allowed",
    });
    expect([...designFilesStore.rows.values()]).toEqual(before);
  });
});

describe("update-file: frame type", () => {
  beforeEach(() => {
    vi.mocked(persistScreenFrameType).mockClear();
    vi.mocked(readDesignDataForUpdate).mockClear();
    vi.mocked(serializeFrameTypeChange).mockClear();
    lockedDesignData.value = {};
  });

  it("stores an explicit frame type change without rewriting content", async () => {
    const before = designFilesStore.rows.get(FILE_ID)!.content;
    await updateFileAction.run({ id: FILE_ID, frameType: "web" } as never);

    // oracle-change: an explicit change now commits in the write transaction with the type's layout.
    expect(serializeFrameTypeChange).toHaveBeenCalledWith(
      {},
      { fileId: FILE_ID, frameType: "web", previousContent: before },
    );
    expect(designsStore.data.get(DESIGN_ID)).toBe('{"frameTypeChanged":true}');
    expect(persistScreenFrameType).not.toHaveBeenCalled();
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(before);
  });

  it("commits an explicit frame type with the content write", async () => {
    const before = designFilesStore.rows.get(FILE_ID)!.content;
    await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" email-"),
      frameType: "hubspot-email",
    } as never);

    expect(serializeFrameTypeChange).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        frameType: "hubspot-email",
        previousContent: before,
      }),
    );
    expect(designsStore.data.get(DESIGN_ID)).toBe('{"frameTypeChanged":true}');
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(
      buildDoc(" email-"),
    );
  });

  it("leaves the frame type alone when the content write fails", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    const before = designFilesStore.rows.get(FILE_ID)!.content;

    await rejectionFrom(() =>
      updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(" email-"),
        expectedVersionHash: sourceContentHash(buildDoc()),
        frameType: "hubspot-email",
      } as never),
    );

    expect(designsStore.data.has(DESIGN_ID)).toBe(false);
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(before);
  });

  it("drops the frame type of a stale content operation", async () => {
    const before = buildDoc(" newer-");
    seedFile(before);
    Object.assign(designFilesStore.rows.get(FILE_ID)!, {
      contentOperationSource: "tab-a",
      contentOperationRevision: 5,
    });

    await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" older-"),
      expectedVersionHash: sourceContentHash(before),
      operationSource: "tab-a",
      operationRevision: 3,
      frameType: "hubspot-email",
    } as never);

    expect(serializeFrameTypeChange).not.toHaveBeenCalled();
    expect(designsStore.data.has(DESIGN_ID)).toBe(false);
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(before);
  });

  it("drops the frame type of a stale mirror write", async () => {
    await applyText(FILE_ID, buildDoc(" live-edit-"), "content", "agent");
    designFilesStore.rows.get(FILE_ID)!.content = buildDoc(" mirror-advanced-");

    const result = await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" caller-stale-mirror-"),
      syncCollab: false,
      expectedVersionHash: sourceContentHash(buildDoc()),
      frameType: "hubspot-email",
    } as never);

    expect(result).toMatchObject({ skippedStaleMirror: true });
    expect(serializeFrameTypeChange).not.toHaveBeenCalled();
    expect(designsStore.data.has(DESIGN_ID)).toBe(false);
  });

  it("rechecks the stored type under the row lock before a non-HTML write", async () => {
    lockedDesignData.value = {
      screenMetadata: { [FILE_ID]: { frameType: "hubspot-email" } },
    };

    const error = await rejectionFrom(() =>
      updateFileAction.run({ id: FILE_ID, fileType: "css" } as never),
    );

    expect(error).toMatchObject({ errorCode: "hubspot_email_html_required" });
    expect(readDesignDataForUpdate).toHaveBeenCalledWith(
      expect.anything(),
      DESIGN_ID,
    );
    expect(designsStore.updatedAt.has(DESIGN_ID)).toBe(false);
  });

  it("rechecks with the file type read under the lock", async () => {
    lockedDesignData.value = {
      screenMetadata: { [FILE_ID]: { frameType: "hubspot-email" } },
    };
    vi.mocked(assertAccess).mockImplementationOnce(async () => {
      Object.assign(designFilesStore.rows.get(FILE_ID)!, { fileType: "css" });
      return { role: "editor", resource: {} } as never;
    });

    const error = await rejectionFrom(() =>
      updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(" saved-"),
      } as never),
    );

    expect(error).toMatchObject({ errorCode: "hubspot_email_html_required" });
  });

  it("rejects email content saved into a file that is not HTML", async () => {
    Object.assign(designFilesStore.rows.get(FILE_ID)!, { fileType: "css" });

    const error = await rejectionFrom(() =>
      updateFileAction.run({
        id: FILE_ID,
        content: createHubSpotEmailHtml(),
      } as never),
    );

    expect(error).toMatchObject({ errorCode: "hubspot_email_html_required" });
  });

  it("stores a legacy email type before an edit that removes the marker", async () => {
    const marked = buildDoc().replace(
      "<title>Doc</title>",
      '<meta name="agent-native:frame-type" content="hubspot-email">\n<title>Doc</title>',
    );
    seedFile(marked);
    const contentAtBackfill: string[] = [];
    vi.mocked(persistScreenFrameType).mockImplementationOnce(async () => {
      contentAtBackfill.push(designFilesStore.rows.get(FILE_ID)!.content);
    });

    await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" unmarked-"),
    } as never);

    expect(persistScreenFrameType).toHaveBeenCalledTimes(1);
    expect(persistScreenFrameType).toHaveBeenCalledWith({
      designId: DESIGN_ID,
      fileId: FILE_ID,
      frameType: "hubspot-email",
      onlyIfAbsent: true,
    });
    expect(contentAtBackfill).toEqual([marked]);
    expect(designFilesStore.rows.get(FILE_ID)!.content).toBe(
      buildDoc(" unmarked-"),
    );
  });

  it("rejects a frame type on an identity-only update", async () => {
    const error = await rejectionFrom(() =>
      updateFileAction.run({
        id: FILE_ID,
        content: buildDoc(),
        expectedVersionHash: sourceContentHash(buildDoc()),
        identityOnly: true,
        operationSource: "tab-1",
        operationRevision: 1,
        frameType: "web",
      } as never),
    );

    expect(error).toMatchObject({ paths: ["identityOnly"] });
    expect(serializeFrameTypeChange).not.toHaveBeenCalled();
  });

  it("does not touch the frame type of an ordinary content save", async () => {
    await updateFileAction.run({
      id: FILE_ID,
      content: buildDoc(" saved-"),
    } as never);

    expect(persistScreenFrameType).not.toHaveBeenCalled();
  });

  it("rejects making a non-HTML file an email frame", async () => {
    const error = await rejectionFrom(() =>
      updateFileAction.run({
        id: FILE_ID,
        fileType: "jsx",
        frameType: "hubspot-email",
      } as never),
    );

    expect(error).toMatchObject({ errorCode: "hubspot_email_html_required" });
    expect(serializeFrameTypeChange).not.toHaveBeenCalled();
  });
});

it("accepts a deferred save only for the account that queued it", async () => {
  const before = buildDoc();
  const next = buildDoc(" edited");
  const save = (expectedActorEmail: string | null) =>
    runWithRequestContext({ userEmail: "author@example.test" }, () =>
      updateFileAction.run({
        id: FILE_ID,
        content: next,
        expectedVersionHash: sourceContentHash(before),
        expectedActorEmail,
      }),
    );
  await expect(save("previous@example.test")).rejects.toMatchObject({
    statusCode: 412,
    errorCode: "save_actor_changed",
  });
  await expect(save(null)).rejects.toMatchObject({
    statusCode: 412,
    errorCode: "save_actor_changed",
  });
  expect(designFilesStore.rows.get(FILE_ID)?.content).toBe(before);
  await expect(save("AUTHOR@example.test")).resolves.toMatchObject({
    updated: true,
  });
  expect(designFilesStore.rows.get(FILE_ID)?.content).toBe(next);
});
