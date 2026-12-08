import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";

import {
  loadActionsFromStaticRegistry,
  runWithRequestContext,
} from "@agent-native/core/server";
import { eq, inArray } from "drizzle-orm";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

import { createMCPServerForRequest } from "../../../packages/core/src/mcp/build-server.js";
import type { ImportContentResult } from "../shared/import/api.js";

const requireFromCore = createRequire(
  new URL("../../../packages/core/package.json", import.meta.url),
);
const [{ Client }, { InMemoryTransport }] = await Promise.all([
  import(requireFromCore.resolve("@modelcontextprotocol/client")),
  import(requireFromCore.resolve("@modelcontextprotocol/server")),
]);

const writeAppStateMock = vi.hoisted(() => vi.fn(async () => undefined));
const listContentOrganizationMembershipsMock = vi.hoisted(() =>
  vi.fn(async () => [] as { orgId: string }[]),
);
const blobs = vi.hoisted(() => ({
  configured: true,
  put: vi.fn(async (input: { key?: string; data: Uint8Array }) => ({
    id: input.key ?? "blob",
    provider: "test",
    opaque: true as const,
    encrypted: false,
    size: input.data.byteLength,
  })),
  delete: vi.fn(async () => ({ deleted: true })),
}));
// Private storage for embedded images: it checks the bytes as the real one
// does and records each image where binding looks its uploader up.
const uploads = vi.hoisted(() => ({
  count: 0,
  upload: vi.fn(),
  delete: vi.fn(),
}));
const flushHook = vi.hoisted(() => ({
  once: null as (() => Promise<unknown>) | null,
}));
vi.mock("./_document-flush.js", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("./_document-flush.js")>();
  return {
    ...original,
    flushOpenDocumentEditorToSql: async (
      ...args: Parameters<typeof original.flushOpenDocumentEditorToSql>
    ) => {
      const hook = flushHook.once;
      flushHook.once = null;
      await hook?.();
      return original.flushOpenDocumentEditorToSql(...args);
    },
  };
});
vi.mock("@agent-native/core/private-media", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@agent-native/core/private-media")>();
  const { eq } = await import("drizzle-orm");
  const media = async () => {
    await actual.privateMediaStore.ready();
    return (await import("../server/db/index.js")).getDb();
  };
  uploads.upload.mockImplementation(
    async (input: Parameters<typeof actual.putPrivateMedia>[0]) => {
      const mimeType = actual.validatePrivateMediaImage(
        input.data,
        input.mimeType,
      );
      const row = {
        id: `00000000-0000-4000-8000-${(++uploads.count).toString(16).padStart(12, "0")}`,
        ownerEmail: input.ownerEmail.trim().toLowerCase(),
        orgId: input.orgId ?? null,
        mimeType,
        filename: input.filename ?? null,
        size: input.data.byteLength,
        sha256: "0",
        blobHandleJson: "{}",
        createdAt: Date.now(),
      };
      await (await media()).insert(actual.privateMedia).values(row);
      return row;
    },
  );
  uploads.delete.mockImplementation(async (id: string) => {
    const deleted = await (
      await media()
    )
      .delete(actual.privateMedia)
      .where(eq(actual.privateMedia.id, id))
      .returning({ id: actual.privateMedia.id });
    return deleted.length > 0;
  });
  return {
    ...actual,
    putPrivateMedia: uploads.upload,
    deletePrivateMedia: uploads.delete,
  };
});
vi.mock("@agent-native/core/application-state", async (importOriginal) => ({
  ...(await importOriginal()),
  writeAppState: writeAppStateMock,
}));
vi.mock("./_content-space-access.js", async (importOriginal) => ({
  ...(await importOriginal()),
  listContentOrganizationMemberships: listContentOrganizationMembershipsMock,
}));
vi.mock("@agent-native/core/private-blob", async (importOriginal) => ({
  ...(await importOriginal()),
  isPrivateBlobConfiguredForRequest: async () => blobs.configured,
  putPrivateBlob: blobs.put,
  deletePrivateBlob: blobs.delete,
}));
const publicFiles = vi.hoisted(() => ({
  count: 0,
  provider: { id: "test" } as { id: string } | null,
  upload: vi.fn(async (input: { filename?: string }) => ({
    url: `/uploads/file-${++publicFiles.count}-${input.filename ?? "file"}`,
    provider: "test",
  })),
  delete: vi.fn(async () => true),
}));
vi.mock("@agent-native/core/file-upload", async (importOriginal) => ({
  ...(await importOriginal()),
  getActiveFileUploadProviderForRequest: async () => publicFiles.provider,
  uploadFile: publicFiles.upload,
  deleteUploadedFile: publicFiles.delete,
}));
const signedFiles = vi.hoisted(() => ({
  fetch: vi.fn(
    async (_url: string, _init?: RequestInit) =>
      new Response(
        new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]),
        { headers: { "content-type": "binary/octet-stream" } },
      ),
  ),
}));
vi.mock("@agent-native/core/extensions/url-safety", async (importOriginal) => ({
  ...(await importOriginal()),
  ssrfSafeFetch: signedFiles.fetch,
}));
const recordChangeSpy = vi.hoisted(() => vi.fn());
vi.mock("@agent-native/core/server", async (importOriginal) => {
  const original =
    await importOriginal<typeof import("@agent-native/core/server")>();
  recordChangeSpy.mockImplementation(original.recordChange);
  return { ...original, recordChange: recordChangeSpy };
});
vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `import-content-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "import-owner@example.com";
const GUIDE = [
  "---",
  "title: Setup guide",
  "---",
  "# Setup guide",
  "",
  "Read this first. ![Diagram](./diagram.png)",
  "",
  "- step one",
  "  - nested detail",
  "",
  "| a | b |",
  "| - | - |",
  "| 1 | 2 |",
  "",
  "See [the FAQ](./faq.md).",
  "",
].join("\n");

let getDb: typeof import("../server/db/index.js").getDb;
let schema: typeof import("../server/db/schema.js");
let createDocument: typeof import("./create-document.js").default;
let importContent: typeof import("./import-content.js").default;
let undoContentImport: typeof import("./undo-content-import.js").default;
let listDocumentHistory: typeof import("./list-document-history.js").default;
let deleteDocumentRecursive: typeof import("./delete-document.js").deleteDocumentRecursive;
let personalContentSpaceId: typeof import("./_content-spaces.js").personalContentSpaceId;
let updateDocument: typeof import("./update-document.js").default;
let editDocument: typeof import("./edit-document.js").default;
let setPageNames: typeof import("./set-page-names.js").default;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  ({ getDb, schema } = await import("../server/db/index.js"));
  createDocument = (await import("./create-document.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  editDocument = (await import("./edit-document.js")).default;
  setPageNames = (await import("./set-page-names.js")).default;
  importContent = (await import("./import-content.js")).default;
  undoContentImport = (await import("./undo-content-import.js")).default;
  listDocumentHistory = (await import("./list-document-history.js")).default;
  ({ deleteDocumentRecursive } = await import("./delete-document.js"));
  ({ personalContentSpaceId } = await import("./_content-spaces.js"));
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
}, 60_000);

let parentNumber = 0;
let PARENT_ID = "";

beforeEach(async () => {
  blobs.configured = true;
  blobs.put.mockReset();
  blobs.put.mockImplementation(storedBlob);
  blobs.delete.mockClear();
  uploads.upload.mockClear();
  uploads.delete.mockClear();
  writeAppStateMock.mockClear();
  publicFiles.provider = { id: "test" };
  publicFiles.upload.mockClear();
  publicFiles.delete.mockClear();
  signedFiles.fetch.mockClear();
  flushHook.once = null;
  PARENT_ID = `import-parent-${++parentNumber}`;
  await asOwner(() => createDocument.run({ id: PARENT_ID, title: "Imports" }));
});

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

async function storedBlob(input: { key?: string; data: Uint8Array }) {
  return {
    id: input.key ?? "blob",
    provider: "test",
    opaque: true as const,
    encrypted: false,
    size: input.data.byteLength,
  };
}

function asOwner<T>(run: () => Promise<T>): Promise<T> {
  return runWithRequestContext({ userEmail: OWNER }, run);
}

function guideFiles(url?: string) {
  return [
    { name: "guide.md", text: GUIDE },
    { name: "diagram.png", ...(url ? { url } : {}) },
    { name: "notes.docx" },
  ];
}

async function importedChildren() {
  return getDb()
    .select()
    .from(schema.documents)
    .where(eq(schema.documents.parentId, PARENT_ID));
}

/** A link to a privately stored image, as a page body keeps it. */
const PRIVATE_IMAGE_LINK = /\/api\/private-media\/[0-9a-f-]{36}/;
/** The bytes a PNG opens with, which is all private storage checks. */
const PNG_BYTES = new Uint8Array([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

/** The private images bound to a page, which its readers can load. */
async function boundImages(documentId: string) {
  const references = await getDb()
    .select({ mediaId: schema.privateMediaReferences.mediaId })
    .from(schema.privateMediaReferences)
    .where(eq(schema.privateMediaReferences.documentId, documentId));
  return references.map((reference) => reference.mediaId).sort();
}

describe("import-content", () => {
  it("previews pages, uploads, and losses without writing", async () => {
    const preview = await asOwner(() =>
      importContent.run({
        files: guideFiles(),
        parentId: PARENT_ID,
        dryRun: true,
      }),
    );

    expect(preview.dryRun).toBe(true);
    expect(preview.storageReady).toBe(true);
    expect(preview.destination).toMatchObject({
      parentId: PARENT_ID,
      title: "Imports",
    });
    expect(preview.pages).toEqual([
      expect.objectContaining({
        id: null,
        sourceName: "guide.md",
        title: "Setup guide",
        titleSource: "frontmatter",
      }),
    ]);
    expect(preview.uploads).toEqual(["diagram.png"]);
    expect(preview.skipped).toEqual([
      { name: "notes.docx", reason: "unsupported-format", format: "docx" },
    ]);
    expect(preview.pages[0].notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "link-target-not-imported",
          samples: ["faq.md"],
        }),
      ]),
    );
    expect(await importedChildren()).toEqual([]);
    expect(blobs.put).not.toHaveBeenCalled();
  });

  it("refuses to apply before referenced images are uploaded", async () => {
    await expect(
      asOwner(() =>
        importContent.run({
          files: guideFiles(),
          parentId: PARENT_ID,
          dryRun: false,
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "IMPORT_IMAGE_NOT_UPLOADED" });
    expect(await importedChildren()).toEqual([]);
  });

  it("refuses a page that grows past what a page can hold once its image urls are filled in", async () => {
    const files = [
      { name: "small.md", text: "# Small\n\nHello." },
      {
        name: "gallery.md",
        text: `# Gallery\n\n${"![D](./diagram.png)\n\n".repeat(130)}`,
      },
      { name: "diagram.png", url: `/uploads/${"d".repeat(4000)}.png` },
    ];
    const preview = await asOwner(() =>
      importContent.run({ files, parentId: PARENT_ID, dryRun: true }),
    );
    expect(preview.pages.map((page) => page.sourceName)).toEqual([
      "small.md",
      "gallery.md",
    ]);

    await expect(
      asOwner(() =>
        importContent.run({ files, parentId: PARENT_ID, dryRun: false }),
      ),
    ).rejects.toMatchObject({ errorCode: "IMPORT_PAGE_TOO_LARGE" });
    expect(await importedChildren()).toEqual([]);
    expect(blobs.put).not.toHaveBeenCalled();
  });

  it("fails closed when file storage is not configured", async () => {
    blobs.configured = false;
    const preview = await asOwner(() =>
      importContent.run({
        files: guideFiles(),
        parentId: PARENT_ID,
        dryRun: true,
      }),
    );
    expect(preview.storageReady).toBe(false);
    await expect(
      asOwner(() =>
        importContent.run({
          files: guideFiles("/uploads/diagram.png"),
          parentId: PARENT_ID,
          dryRun: false,
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "IMPORT_STORAGE_UNAVAILABLE" });
    expect(await importedChildren()).toEqual([]);
  });

  it("reports an import with only unsupported files as not supported yet", async () => {
    await expect(
      asOwner(() =>
        importContent.run({
          files: [{ name: "deck.pptx" }],
          parentId: PARENT_ID,
          dryRun: false,
        }),
      ),
    ).rejects.toMatchObject({
      errorCode: "IMPORT_NOTHING_TO_IMPORT",
      message: expect.stringContaining("not supported yet"),
    });
  });

  it("skips images that share a name instead of guessing which one a page means", async () => {
    const preview = await asOwner(() =>
      importContent.run({
        files: [
          { name: "guide.md", text: "# Guide\n\n![Logo](images/logo.png)" },
          { name: "logo.png", url: "/uploads/first-logo.png" },
          { name: "logo.png", url: "/uploads/second-logo.png" },
        ],
        parentId: PARENT_ID,
        dryRun: true,
      }),
    );
    expect(preview.pages[0].notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "asset-missing" }),
      ]),
    );
    expect(preview.uploads).toEqual([]);
    expect(preview.skipped).toEqual([
      { name: "logo.png", reason: "duplicate-name", format: "png" },
      { name: "logo.png", reason: "duplicate-name", format: "png" },
    ]);
  });

  it("creates a child page with provenance and an import History entry, once per key", async () => {
    const previewed = await asOwner(() =>
      importContent.run({
        files: guideFiles(),
        parentId: PARENT_ID,
        dryRun: true,
        idempotencyKey: "guide-1",
      }),
    );
    const applied = await asOwner(() =>
      importContent.run({
        files: guideFiles("/uploads/diagram.png"),
        parentId: PARENT_ID,
        dryRun: false,
        idempotencyKey: "guide-1",
      }),
    );
    expect(applied.importId).toBe(previewed.importId);
    const [page] = applied.pages;
    expect(page.id).toEqual(expect.any(String));
    expect(page.urlPath).toBe(`/page/${page.id}`);

    const children = await importedChildren();
    expect(children).toHaveLength(1);
    expect(children[0]).toMatchObject({
      id: page.id,
      title: "Setup guide",
      createdBy: OWNER,
    });
    expect(children[0].content).not.toMatch(/^#\s+Setup guide/m);
    expect(children[0].content).toContain("/uploads/diagram.png");
    expect(children[0].content).toContain("nested detail");

    const [record] = await getDb()
      .select()
      .from(schema.documentImports)
      .where(eq(schema.documentImports.documentId, page.id!));
    expect(record).toMatchObject({
      importId: applied.importId,
      sourceName: "guide.md",
      sourceFormat: "markdown",
      importedTitle: "Setup guide",
      requestSha256: expect.any(String),
      importedStateSha256: expect.any(String),
    });
    expect(record.originalBlob).not.toContain("Read this first");
    expect(blobs.put).toHaveBeenCalledTimes(1);

    const history = await asOwner(() =>
      listDocumentHistory.run({ documentId: page.id!, limit: 10 }),
    );
    expect(history.groups).toEqual([
      expect.objectContaining({
        kind: "operation",
        operation: "import-content",
        importSourceName: "guide.md",
      }),
    ]);

    const retried = await asOwner(() =>
      importContent.run({
        files: guideFiles("/uploads/diagram.png"),
        parentId: PARENT_ID,
        dryRun: false,
        idempotencyKey: "guide-1",
      }),
    );
    expect(retried.importId).toBe(applied.importId);
    expect(retried.pages.map((entry) => entry.id)).toEqual([page.id]);
    expect(await importedChildren()).toHaveLength(1);
    expect(blobs.put).toHaveBeenCalledTimes(1);

    await expect(
      asOwner(() =>
        importContent.run({
          files: [{ name: "guide.md", text: `${GUIDE}\nMore.` }],
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "guide-1",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "IDEMPOTENCY_KEY_REUSED" });
    await expect(
      asOwner(() =>
        importContent.run({
          files: guideFiles("/uploads/diagram-replaced.png"),
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "guide-1",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "IDEMPOTENCY_KEY_REUSED" });

    const otherParent = `${PARENT_ID}-other`;
    await asOwner(() =>
      createDocument.run({ id: otherParent, title: "Elsewhere" }),
    );
    await expect(
      asOwner(() =>
        importContent.run({
          files: guideFiles("/uploads/diagram.png"),
          parentId: otherParent,
          dryRun: false,
          idempotencyKey: "guide-1",
        }),
      ),
    ).rejects.toMatchObject({ errorCode: "IDEMPOTENCY_KEY_REUSED" });
  });

  it("links imported pages to each other", async () => {
    const applied = await asOwner(() =>
      importContent.run({
        files: [
          { name: "guide.md", text: "# Guide\n\nSee [the FAQ](./faq.md)." },
          { name: "faq.md", text: "# FAQ\n\nAnswers." },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const faq = applied.pages.find((entry) => entry.sourceName === "faq.md")!;
    const [guide] = await getDb()
      .select()
      .from(schema.documents)
      .where(
        eq(
          schema.documents.id,
          applied.pages.find((entry) => entry.sourceName === "guide.md")!.id!,
        ),
      );
    expect(guide.content).toContain(`/page/${faq.id}`);
  });

  it("previews a top-level import without creating the caller's workspaces", async () => {
    const newcomer = "first-import@example.com";
    const preview = await runWithRequestContext({ userEmail: newcomer }, () =>
      importContent.run({
        files: [{ name: "notes.md", text: "# Notes\n\nHello." }],
        dryRun: true,
      }),
    );
    expect(preview.destination.spaceId).toBe(personalContentSpaceId(newcomer));
    expect(
      await getDb()
        .select()
        .from(schema.contentSpaces)
        .where(eq(schema.contentSpaces.id, personalContentSpaceId(newcomer))),
    ).toEqual([]);
  });

  it("creates a page once when two applies with one key race", async () => {
    const apply = () =>
      asOwner(() =>
        importContent.run({
          files: guideFiles("/uploads/diagram.png"),
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "race-1",
        }),
      );
    const [first, second] = await Promise.all([apply(), apply()]);
    expect(second.pages.map((page) => page.id)).toEqual(
      first.pages.map((page) => page.id),
    );
    expect(await importedChildren()).toHaveLength(1);
    const records = await getDb()
      .select()
      .from(schema.documentImports)
      .where(eq(schema.documentImports.importId, first.importId));
    expect(records).toHaveLength(1);
    const history = await asOwner(() =>
      listDocumentHistory.run({ documentId: first.pages[0].id!, limit: 10 }),
    );
    expect(history.groups).toHaveLength(1);
    // The losing attempt's original is removed; the recorded one is kept.
    expect(blobs.put).toHaveBeenCalledTimes(2);
    expect(blobs.delete).toHaveBeenCalledTimes(1);
    expect(blobs.delete).not.toHaveBeenCalledWith(
      JSON.parse(records[0].originalBlob),
    );
  });

  it("deletes the embedded image a losing retry uploaded, and keeps the page's", async () => {
    const apply = () =>
      asOwner(() =>
        importContent.run({
          files: [
            {
              name: "chart.md",
              text: "# Chart\n\n![Chart](data:image/png;base64,iVBORw0KGgo=)",
            },
          ],
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "race-embedded",
        }),
      );
    await Promise.all([apply(), apply()]);
    const [page] = await importedChildren();
    expect(uploads.upload).toHaveBeenCalledTimes(2);
    expect(uploads.delete).toHaveBeenCalledTimes(1);
    const [[deleted]] = uploads.delete.mock.calls as unknown as [[string]];
    expect(page.content).toMatch(PRIVATE_IMAGE_LINK);
    expect(page.content).not.toContain(deleted);
    // The page's own image is bound to it, so its readers can load it.
    const match = page.content.match(PRIVATE_IMAGE_LINK);
    assert(match);
    const [kept] = match;
    expect(await boundImages(page.id)).toEqual([kept.split("/").pop()]);
  });

  it("keeps a created page and its embedded image when a step after the page saves fails", async () => {
    writeAppStateMock.mockRejectedValueOnce(new Error("refresh failed"));
    const applied = await asOwner(() =>
      importContent.run({
        files: [
          {
            name: "chart.md",
            text: "# Chart\n\n![Chart](data:image/png;base64,iVBORw0KGgo=)",
          },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const [page] = await importedChildren();
    expect(applied.pages.map((entry) => entry.id)).toEqual([page.id]);
    expect(page.content).toMatch(PRIVATE_IMAGE_LINK);
    expect(uploads.upload).toHaveBeenCalledTimes(1);
    expect(uploads.delete).not.toHaveBeenCalled();
  });

  it("keeps the embedded image of a page that may have saved when it can't look the page up", async () => {
    writeAppStateMock.mockImplementationOnce(async () => {
      vi.spyOn(getDb(), "select").mockImplementationOnce(() => {
        const lookup = {
          from: () => lookup,
          leftJoin: () => lookup,
          where: () => Promise.reject(new Error("connection reset")),
        };
        return lookup as never;
      });
      throw new Error("refresh failed");
    });
    const stopped = await asOwner(() =>
      importContent.run({
        files: [
          {
            name: "chart.md",
            text: "# Chart\n\n![Chart](data:image/png;base64,iVBORw0KGgo=)",
          },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    ).catch((error: unknown) => error);
    expect(stopped).toMatchObject({ errorCode: "IMPORT_INCOMPLETE" });
    const [page] = await importedChildren();
    expect(page.content).toMatch(PRIVATE_IMAGE_LINK);
    expect(uploads.delete).not.toHaveBeenCalled();
    expect(blobs.delete).not.toHaveBeenCalled();
  });

  it.each([
    ["percent-encoded", "data:image/png,%89PNG%0D%0A%1A%0A"],
    ["base64 with a percent escape", "data:image/png;base64,iVBORw0KGgo%3D"],
  ])("uploads the bytes a %s embedded image spells", async (_, url) => {
    await asOwner(() =>
      importContent.run({
        files: [{ name: "logo.md", text: `# Logo\n\n![Logo](${url})` }],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const [[uploaded]] = uploads.upload.mock.calls as unknown as [
      [{ data: Uint8Array }],
    ];
    expect([...uploaded.data]).toEqual([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    ]);
    const [page] = await importedChildren();
    expect(page.content).toMatch(PRIVATE_IMAGE_LINK);
  });

  it("stores embedded images privately, bound to each page that shows them", async () => {
    const chart = "![Chart](data:image/png;base64,iVBORw0KGgo=)";
    await asOwner(() =>
      importContent.run({
        files: [
          { name: "a.md", text: `# A\n\n${chart}` },
          { name: "b.md", text: `# B\n\n${chart}` },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    // One upload serves both pages, in the workspace they join.
    expect(uploads.upload).toHaveBeenCalledTimes(1);
    expect(uploads.upload).toHaveBeenCalledWith(
      expect.objectContaining({ ownerEmail: OWNER, orgId: null }),
    );
    const pages = await importedChildren();
    expect(pages).toHaveLength(2);
    const [first] = pages;
    assert(first);
    const match = first.content.match(PRIVATE_IMAGE_LINK);
    assert(match);
    const [link] = match;
    const mediaId = link.split("/").pop();
    assert(mediaId);
    for (const page of pages) {
      expect(page.content).toContain(link);
      expect(await boundImages(page.id)).toEqual([mediaId]);
    }
    expect(await boundImages(PARENT_ID)).toEqual([]);
  });

  it("refuses an embedded image whose bytes aren't the type it names, before any page", async () => {
    const refused = await asOwner(() =>
      importContent.run({
        files: [
          { name: "fine.md", text: "# Fine\n\nNo images." },
          {
            name: "chart.md",
            text: "# Chart\n\n![Chart](data:image/png;base64,AAAA)",
          },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    ).catch((error: unknown) => error);
    expect(refused).toMatchObject({
      errorCode: "IMPORT_IMAGE_INVALID",
      statusCode: 415,
    });
    expect((refused as Error).message).toContain("chart.md");
    expect(await importedChildren()).toEqual([]);
  });

  it("binds an image the importer uploaded for a file, and no one else's", async () => {
    const mine = await uploads.upload({
      ownerEmail: OWNER,
      data: PNG_BYTES,
      mimeType: "image/png",
    });
    await asOwner(() =>
      importContent.run({
        files: guideFiles(`/api/private-media/${mine.id}`),
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const [guide] = await importedChildren();
    expect(guide.content).toContain(`/api/private-media/${mine.id}`);
    expect(await boundImages(guide.id)).toEqual([mine.id]);

    const theirs = await uploads.upload({
      ownerEmail: "someone-else@example.com",
      data: PNG_BYTES,
      mimeType: "image/png",
    });
    const otherParent = `${PARENT_ID}-other`;
    await asOwner(() =>
      createDocument.run({ id: otherParent, title: "Other imports" }),
    );
    await asOwner(() =>
      importContent.run({
        files: guideFiles(`/api/private-media/${theirs.id}`),
        parentId: otherParent,
        dryRun: false,
      }),
    );
    const [copied] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.parentId, otherParent));
    assert(copied);
    expect(copied.content).toContain(`/api/private-media/${theirs.id}`);
    // Nobody who can read the page gains the image by linking it.
    expect(await boundImages(copied.id)).toEqual([]);
  });

  it("binds a key to one set of files when two applies with different files race", async () => {
    const apply = (name: string) =>
      asOwner(() =>
        importContent.run({
          files: [{ name, text: `# ${name}\n\nBody.` }],
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "race-2",
        }),
      );
    const results = await Promise.allSettled([apply("a.md"), apply("b.md")]);
    expect(results.map((result) => result.status).sort()).toEqual([
      "fulfilled",
      "rejected",
    ]);
    expect(
      results.find((result) => result.status === "rejected"),
    ).toMatchObject({ reason: { errorCode: "IDEMPOTENCY_KEY_REUSED" } });
    expect(await importedChildren()).toHaveLength(1);
  });

  it("names the pages it created when an import stops partway, and finishes on retry", async () => {
    const files = [
      { name: "a.md", text: "# A\n\nFirst." },
      { name: "b.md", text: "# B\n\nSecond." },
    ];
    blobs.put.mockImplementationOnce(storedBlob);
    blobs.put.mockImplementationOnce(async () => null as never);
    const stopped = await asOwner(() =>
      importContent.run({
        files,
        parentId: PARENT_ID,
        dryRun: false,
        idempotencyKey: "partial-1",
      }),
    ).catch((error: unknown) => error);
    expect(stopped).toMatchObject({
      errorCode: "IMPORT_INCOMPLETE",
      message: expect.stringContaining("Imported 1 of 2 pages"),
      details: {
        importId: expect.any(String),
        documentIds: [expect.any(String)],
        cause: "IMPORT_STORAGE_UNAVAILABLE",
      },
    });
    expect(await importedChildren()).toHaveLength(1);
    const { details } = stopped as {
      details: { importId: string; documentIds: string[] };
    };

    const finished = await asOwner(() =>
      importContent.run({
        files,
        parentId: PARENT_ID,
        dryRun: false,
        idempotencyKey: "partial-1",
      }),
    );
    expect(finished.importId).toBe(details.importId);
    expect(finished.pages.map((page) => page.id)).toContain(
      details.documentIds[0],
    );
    expect(await importedChildren()).toHaveLength(2);
  });

  it("doesn't offer the same key again when a retry stops at a bad image", async () => {
    const files = [
      { name: "a.md", text: "# A\n\nFirst." },
      {
        name: "b.md",
        text: "# B\n\n![Chart](data:image/png;base64,iVBORw0KGgo=)",
      },
    ];
    const request = {
      files,
      parentId: PARENT_ID,
      dryRun: false,
      idempotencyKey: "partial-bad-image",
    };
    blobs.put.mockImplementationOnce(storedBlob);
    blobs.put.mockImplementationOnce(async () => null as never);
    const stopped = await asOwner(() => importContent.run(request)).catch(
      (error: unknown) => error,
    );
    expect(stopped).toMatchObject({ errorCode: "IMPORT_INCOMPLETE" });

    // Storage now refuses the image the first try stored, as it would one
    // stored before images were checked.
    const { PrivateMediaValidationError } =
      await import("@agent-native/core/private-media");
    uploads.upload.mockImplementationOnce(async () => {
      throw new PrivateMediaValidationError(
        "The file's contents don't match its image type.",
        415,
      );
    });
    const retried = await asOwner(() => importContent.run(request)).catch(
      (error: unknown) => error,
    );
    expect(retried).toMatchObject({
      errorCode: "IMPORT_INCOMPLETE",
      message: expect.stringContaining("with a new idempotencyKey"),
      details: {
        documentIds: [expect.any(String)],
        cause: "IMPORT_IMAGE_INVALID",
      },
    });
    expect((retried as Error).message).not.toContain(
      "same idempotencyKey to finish",
    );
    expect(await importedChildren()).toHaveLength(1);
  });

  it("reports an unexpected stop without its raw message, even when the page lookup fails", async () => {
    const files = [
      { name: "a.md", text: "# A\n\nFirst." },
      { name: "b.md", text: "# B\n\nSecond." },
    ];
    blobs.put.mockImplementationOnce(storedBlob);
    blobs.put.mockImplementationOnce(async () => {
      vi.spyOn(getDb(), "select").mockImplementationOnce(() => {
        throw new Error("connection reset");
      });
      throw new Error("insert failed with params: PRIVATE-BODY-TEXT");
    });
    const stopped = await asOwner(() =>
      importContent.run({
        files,
        parentId: PARENT_ID,
        dryRun: false,
        idempotencyKey: "partial-2",
      }),
    ).catch((error: unknown) => error);
    expect(stopped).toMatchObject({
      errorCode: "IMPORT_INCOMPLETE",
      details: {
        documentIds: [expect.any(String)],
        documentIdsComplete: false,
        cause: "unexpected",
      },
    });
    expect((stopped as Error).message).not.toContain("PRIVATE-BODY-TEXT");
    expect(await importedChildren()).toHaveLength(1);
  });

  it("reports an unexpected failure before any page lands without its raw message", async () => {
    blobs.put.mockImplementationOnce(async () => {
      throw new Error("insert failed with params: PRIVATE-BODY-TEXT");
    });
    const failed = await asOwner(() =>
      importContent.run({
        files: [{ name: "a.md", text: "# A\n\nFirst." }],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    ).catch((error: unknown) => error);
    expect((failed as Error).message).toBe(
      "The server hit an unexpected error before any page was imported.",
    );
    expect(await importedChildren()).toHaveLength(0);
  });

  it("keeps raw frontmatter values out of the import record", async () => {
    const applied = await asOwner(() =>
      importContent.run({
        files: [
          {
            name: "embedded.md",
            text: "---\nattachment: data:image/png;base64,UklTS1lQQVlMT0FE\n---\n# Embedded\n\nBody.",
          },
          {
            name: "scalar.md",
            text: "---\ndata:image/png;base64,U0NBTEFSUEFZTE9BRA\n---\n# Scalar\n\nBody.",
          },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const records = await getDb()
      .select()
      .from(schema.documentImports)
      .where(eq(schema.documentImports.importId, applied.importId));
    expect(records).toHaveLength(2);
    expect(JSON.stringify(records)).not.toContain("UklTS1lQQVlMT0FE");
    expect(JSON.stringify(records)).not.toContain("U0NBTEFSUEFZTE9BRA");
  });
});

describe("Notion export import", () => {
  const ID = {
    plan: "0f1e2d3c4b5a69788796a5b4c3d2e1f0",
    child: "1f1e2d3c4b5a69788796a5b4c3d2e1f0",
    tasks: "2f1e2d3c4b5a69788796a5b4c3d2e1f0",
    row: "3f1e2d3c4b5a69788796a5b4c3d2e1f0",
  };
  const CHART =
    "https://file.notion.so/f/f/space/block/chart.png?expirationTimestamp=1700000000000&signature=secret";
  const PLAN = `Plan ${ID.plan}.md`;
  const CHILD = `Plan/Child ${ID.child}.md`;
  const TASKS_ALL = `Plan/Tasks ${ID.tasks}_all.csv`;

  function present<T>(value: T | null | undefined): T {
    if (value === null || value === undefined) {
      throw new Error("Expected a value");
    }
    return value;
  }

  function notionFiles(note = "") {
    return [
      {
        name: PLAN,
        text: [
          "# Plan",
          "",
          `See [Child](Plan/Child%20${ID.child}.md) and [Tasks](Plan/Tasks%20${ID.tasks}.csv).`,
          "",
          `![Chart](${CHART})`,
          note,
        ].join("\n"),
      },
      {
        name: CHILD,
        text: `# Child\n\nBack to [Plan](../Plan%20${ID.plan}.md).\n${note}`,
      },
      { name: `Plan/Tasks ${ID.tasks}.csv` },
      { name: TASKS_ALL, url: "/uploads/tasks.csv" },
      {
        name: `Plan/Tasks/Row ${ID.row}.md`,
        text: "# Row\n\nStatus: Done\nDue: Today\n",
      },
    ];
  }

  it("previews the page tree and names the database it leaves for later", async () => {
    const preview = await asOwner(() =>
      importContent.run({
        files: notionFiles(),
        parentId: PARENT_ID,
        dryRun: true,
      }),
    );

    expect(
      preview.pages.map((page) => [
        page.sourceName,
        page.parentSourceName,
        page.title,
      ]),
    ).toEqual([
      [PLAN, null, "Plan"],
      [CHILD, PLAN, "Child"],
    ]);
    expect(preview.databases).toEqual([
      {
        name: "Tasks",
        sourceName: `Plan/Tasks ${ID.tasks}.csv`,
        rows: 1,
        csvKept: true,
      },
    ]);
    expect(preview.uploads).toEqual([TASKS_ALL]);
    expect(preview.skipped).toEqual([]);
    expect(preview.message).toContain("1 Notion database not imported yet");
    expect(signedFiles.fetch).not.toHaveBeenCalled();
    expect(preview.pages[0].notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "expiring-link-rehosted",
          samples: ["chart.png"],
        }),
      ]),
    );
    expect(JSON.stringify(preview)).not.toContain("signature=secret");
  });

  it("nests subpages, uploads signed files, and points links at the new pages", async () => {
    const applied = await asOwner(() =>
      importContent.run({
        files: notionFiles(),
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const planId = present(applied.pages[0]?.id);
    const childId = present(applied.pages[1]?.id);
    const rows = await getDb()
      .select()
      .from(schema.documents)
      .where(inArray(schema.documents.id, [planId, childId]));
    const plan = present(rows.find((row) => row.id === planId));
    const child = present(rows.find((row) => row.id === childId));

    expect(plan.parentId).toBe(PARENT_ID);
    expect(child.parentId).toBe(planId);
    expect(plan.content).toContain(`/page/${childId}`);
    expect(plan.content).toContain("/uploads/tasks.csv");
    expect(plan.content).toMatch(PRIVATE_IMAGE_LINK);
    expect(plan.content).not.toContain("signature=secret");
    expect(child.content).toContain(`/page/${planId}`);
    expect(signedFiles.fetch).toHaveBeenCalledTimes(1);
    expect(signedFiles.fetch.mock.calls[0]?.[0]).toBe(CHART);
    expect(uploads.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        ownerEmail: OWNER,
        filename: "chart.png",
        mimeType: "image/png",
      }),
    );
    expect(publicFiles.upload).not.toHaveBeenCalled();

    const records = await getDb()
      .select()
      .from(schema.documentImports)
      .where(eq(schema.documentImports.importId, applied.importId));
    expect(records.map((record) => record.sourceFormat)).toEqual([
      "notion-export",
      "notion-export",
    ]);
  });

  it("keeps a signed link it can't fetch without its signature, and reports the file lost", async () => {
    signedFiles.fetch.mockResolvedValueOnce(
      new Response(null, { status: 403 }),
    );
    const applied = await asOwner(() =>
      importContent.run({
        files: notionFiles(),
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const plan = applied.pages[0];
    const [stored] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, present(plan.id)));

    expect(stored.content).toContain(CHART.split("?")[0]);
    expect(stored.content).not.toContain("signature=secret");
    expect(plan.status).toBe("lost");
    expect(plan.notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "expiring-link-not-rehosted",
          samples: ["chart.png"],
        }),
      ]),
    );
    expect(uploads.upload).not.toHaveBeenCalled();
  });

  it("needs file storage before it can store a PDF behind a signed link", async () => {
    publicFiles.provider = null;
    const pdf =
      "https://prod-files-secure.s3.us-west-2.amazonaws.com/space/block/Spec.pdf?X-Amz-Expires=3600&X-Amz-Signature=secret";
    const preview = (text: string) =>
      asOwner(() =>
        importContent.run({
          files: [{ name: `Spec ${ID.plan}.md`, text }],
          parentId: PARENT_ID,
          dryRun: true,
        }),
      );

    expect((await preview(`# Spec\n\n[Spec](${pdf})`)).storageReady).toBe(
      false,
    );
    expect((await preview(`# Spec\n\n![Chart](${CHART})`)).storageReady).toBe(
      true,
    );
    expect(signedFiles.fetch).not.toHaveBeenCalled();
  });

  it("stores a PDF behind a signed link in file storage, which holds more than images", async () => {
    const pdf =
      "https://prod-files-secure.s3.us-west-2.amazonaws.com/space/block/Spec.pdf?X-Amz-Expires=3600&X-Amz-Signature=secret";
    signedFiles.fetch.mockResolvedValueOnce(
      new Response(new TextEncoder().encode("%PDF-1.7\n"), {
        headers: { "content-type": "application/pdf" },
      }),
    );
    const applied = await asOwner(() =>
      importContent.run({
        files: [
          { name: `Spec ${ID.plan}.md`, text: `# Spec\n\n[Spec](${pdf})` },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const [stored] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, present(applied.pages[0]?.id)));

    expect(publicFiles.upload).toHaveBeenCalledWith(
      expect.objectContaining({
        filename: "Spec.pdf",
        mimeType: "application/pdf",
      }),
    );
    expect(stored.content).toContain("/uploads/file-");
    expect(stored.content).not.toContain("X-Amz-Signature");
    expect(uploads.upload).not.toHaveBeenCalled();
  });

  it("keeps signed links as links once the import's time for them is spent", async () => {
    const later = CHART.replace("chart.png", "later.png");
    const realNow = Date.now;
    const clock = vi.spyOn(Date, "now");
    signedFiles.fetch.mockImplementationOnce(async () => {
      clock.mockImplementation(() => realNow() + 10 * 60_000);
      return new Response(
        new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]),
        { headers: { "content-type": "image/png" } },
      );
    });
    try {
      const applied = await asOwner(() =>
        importContent.run({
          files: [
            {
              name: `Two ${ID.plan}.md`,
              text: `# Two\n\n![Chart](${CHART})\n\n![Later](${later})`,
            },
          ],
          parentId: PARENT_ID,
          dryRun: false,
        }),
      );
      const page = present(applied.pages[0]);
      const [stored] = await getDb()
        .select()
        .from(schema.documents)
        .where(eq(schema.documents.id, present(page.id)));

      expect(signedFiles.fetch).toHaveBeenCalledTimes(1);
      expect(signedFiles.fetch.mock.calls[0]?.[0]).toBe(CHART);
      expect(stored.content).toMatch(PRIVATE_IMAGE_LINK);
      expect(stored.content).toContain(later.split("?")[0]);
      expect(stored.content).not.toContain("signature=secret");
      expect(page.notes).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            kind: "expiring-link-not-rehosted",
            samples: ["later.png"],
          }),
        ]),
      );
    } finally {
      clock.mockRestore();
    }
  });

  it("keeps a signed image past what private storage takes as a link", async () => {
    const megabyte = new Uint8Array(1024 * 1024);
    let sent = 0;
    signedFiles.fetch.mockResolvedValueOnce(
      new Response(
        new ReadableStream<Uint8Array>({
          pull(controller) {
            if (sent++ < 20) controller.enqueue(megabyte);
            else controller.close();
          },
        }),
        { headers: { "content-type": "image/png" } },
      ),
    );
    const applied = await asOwner(() =>
      importContent.run({
        files: notionFiles(),
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const plan = present(applied.pages[0]);
    const [stored] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, present(plan.id)));

    expect(stored.content).toContain(CHART.split("?")[0]);
    expect(plan.notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "expiring-link-not-rehosted",
          samples: ["chart.png"],
        }),
      ]),
    );
    expect(uploads.upload).not.toHaveBeenCalled();
    expect(sent).toBeLessThan(20);
  });

  it("says when the same files were imported before, until those pages go to Trash", async () => {
    const files = () => notionFiles("Imported twice.");
    const applied = await asOwner(() =>
      importContent.run({
        files: files(),
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const again = await asOwner(() =>
      importContent.run({
        files: files(),
        parentId: PARENT_ID,
        dryRun: true,
      }),
    );
    expect(again.pages.map((page) => page.alreadyImportedAt)).toEqual([
      expect.any(String),
      expect.any(String),
    ]);

    const undone = await asOwner(() =>
      undoContentImport.run({ importId: applied.importId }),
    );
    expect([...undone.trashedIds].sort()).toEqual(
      applied.pages.map((page) => present(page.id)).sort(),
    );
    const afterUndo = await asOwner(() =>
      importContent.run({
        files: files(),
        parentId: PARENT_ID,
        dryRun: true,
      }),
    );
    expect(afterUndo.pages.map((page) => page.alreadyImportedAt)).toEqual([
      null,
      null,
    ]);
  });

  it("refuses an export that holds only a database, and names it", async () => {
    const files = notionFiles().filter(
      (file) => !file.name.startsWith("Plan/Child") && file.name !== PLAN,
    );
    const preview = await asOwner(() =>
      importContent.run({ files, parentId: PARENT_ID, dryRun: true }),
    );
    expect(preview.pages).toEqual([]);
    expect(preview.databases).toEqual([
      expect.objectContaining({ name: "Tasks", rows: 1, csvKept: false }),
    ]);

    await expect(
      asOwner(() =>
        importContent.run({ files, parentId: PARENT_ID, dryRun: false }),
      ),
    ).rejects.toMatchObject({
      errorCode: "IMPORT_NOTHING_TO_IMPORT",
      message: expect.stringContaining("Tasks"),
    });
  });
});

describe("undo-content-import", () => {
  async function importGuide() {
    return asOwner(() =>
      importContent.run({
        files: guideFiles("/uploads/diagram.png"),
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
  }

  it("moves untouched imported pages to Trash", async () => {
    const applied = await importGuide();
    const undone = await asOwner(() =>
      undoContentImport.run({ importId: applied.importId }),
    );
    expect(undone.trashedIds).toEqual([applied.pages[0].id]);
    const [page] = await importedChildren();
    expect(page.trashedAt).toEqual(expect.any(String));

    const again = await asOwner(() =>
      undoContentImport.run({ importId: applied.importId }),
    );
    expect(again.trashedIds).toEqual([]);
  });

  it("refuses an agent undoing an import whose page a person locked", async () => {
    const applied = await importGuide();
    const pageId = applied.pages[0].id;
    await getDb()
      .update(schema.documents)
      .set({ agentTextLocked: 1 })
      .where(eq(schema.documents.id, pageId));

    await expect(
      asOwner(() =>
        undoContentImport.run(
          { importId: applied.importId },
          { caller: "mcp", userEmail: OWNER },
        ),
      ),
    ).rejects.toMatchObject({ errorCode: "AGENT_TEXT_LOCKED" });
    const [page] = await getDb()
      .select({ trashedAt: schema.documents.trashedAt })
      .from(schema.documents)
      .where(eq(schema.documents.id, pageId));
    expect(page.trashedAt).toBeNull();

    const undone = await asOwner(() =>
      undoContentImport.run(
        { importId: applied.importId },
        { caller: "frontend", userEmail: OWNER },
      ),
    );
    expect(undone.trashedIds).toEqual([pageId]);
  });

  it("refuses to retry an undone import instead of reporting its pages imported", async () => {
    const apply = () =>
      asOwner(() =>
        importContent.run({
          files: guideFiles("/uploads/diagram.png"),
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "undone-1",
        }),
      );
    const applied = await apply();
    await asOwner(() => undoContentImport.run({ importId: applied.importId }));

    await expect(apply()).rejects.toMatchObject({
      errorCode: "IMPORT_PAGE_TRASHED",
    });
    const [page] = await importedChildren();
    expect(page.trashedAt).toEqual(expect.any(String));
  });

  it("stops an import whose pages are undone while it runs", async () => {
    const apply = (dryRun: boolean) =>
      asOwner(() =>
        importContent.run({
          files: [
            { name: "a.md", text: "# A\n\nFirst." },
            { name: "b.md", text: "# B\n\nSecond." },
          ],
          parentId: PARENT_ID,
          dryRun,
          idempotencyKey: "undone-midway",
        }),
      );
    const { importId } = await apply(true);
    blobs.put.mockImplementationOnce(storedBlob);
    blobs.put.mockImplementationOnce(async (input) => {
      await undoContentImport.run({ importId });
      return storedBlob(input);
    });

    await expect(apply(false)).rejects.toMatchObject({
      errorCode: "IMPORT_PAGE_TRASHED",
    });
    const children = await importedChildren();
    expect(children).toHaveLength(1);
    expect(children[0].trashedAt).toEqual(expect.any(String));
  });

  it("refuses a racing apply whose page was undone while it uploaded", async () => {
    const apply = () =>
      asOwner(() =>
        importContent.run({
          files: guideFiles("/uploads/diagram.png"),
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "race-undone",
        }),
      );
    blobs.put.mockImplementationOnce(async (input) => {
      const applied = await apply();
      await undoContentImport.run({ importId: applied.importId });
      return storedBlob(input);
    });

    await expect(apply()).rejects.toMatchObject({
      errorCode: "IMPORT_PAGE_TRASHED",
    });
    const children = await importedChildren();
    expect(children).toHaveLength(1);
    expect(children[0].trashedAt).toEqual(expect.any(String));
  });

  it("refuses a racing apply once another page from the import is in Trash", async () => {
    const apply = () =>
      asOwner(() =>
        importContent.run({
          files: [
            { name: "a.md", text: "# A\n\nFirst." },
            { name: "b.md", text: "# B\n\nSecond." },
          ],
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "race-trashed-sibling",
        }),
      );
    let applied: Awaited<ReturnType<typeof apply>> | undefined;
    // The racing apply uploads a.md's original, the other apply runs whole,
    // then a.md's page goes to Trash while the racing apply uploads b.md's.
    blobs.put.mockImplementationOnce(async (input) => {
      applied = await apply();
      return storedBlob(input);
    });
    blobs.put.mockImplementationOnce(storedBlob);
    blobs.put.mockImplementationOnce(storedBlob);
    blobs.put.mockImplementationOnce(async (input) => {
      const page = applied!.pages.find((entry) => entry.sourceName === "a.md");
      await getDb()
        .update(schema.documents)
        .set({ trashedAt: new Date().toISOString() })
        .where(eq(schema.documents.id, page!.id!));
      return storedBlob(input);
    });

    await expect(apply()).rejects.toMatchObject({
      errorCode: "IMPORT_PAGE_TRASHED",
    });
  });

  it("refuses while the import is still adding pages", async () => {
    const apply = () =>
      asOwner(() =>
        importContent.run({
          files: [
            { name: "a.md", text: "# A\n\nFirst." },
            { name: "b.md", text: "# B\n\nSecond." },
          ],
          parentId: PARENT_ID,
          dryRun: false,
          idempotencyKey: "in-progress-1",
        }),
      );
    blobs.put.mockImplementationOnce(storedBlob);
    blobs.put.mockImplementationOnce(async () => null as never);
    const stopped = await apply().catch((error: unknown) => error);
    const { importId } = (stopped as { details: { importId: string } }).details;
    // The import's second page lands after Undo read which pages it made.
    flushHook.once = apply;

    await expect(
      asOwner(() => undoContentImport.run({ importId })),
    ).rejects.toMatchObject({ errorCode: "IMPORT_IN_PROGRESS" });
    const children = await importedChildren();
    expect(children).toHaveLength(2);
    expect(children.map((page) => page.trashedAt)).toEqual([null, null]);
  });

  it("moves an imported page to Trash after someone else became its owner", async () => {
    const applied = await importGuide();
    const id = applied.pages[0].id!;
    const newOwner = "new-owner@example.com";
    await getDb()
      .update(schema.documents)
      .set({ ownerEmail: newOwner })
      .where(eq(schema.documents.id, id));
    await getDb().insert(schema.documentShares).values({
      id: crypto.randomUUID(),
      resourceId: id,
      principalType: "user",
      principalId: OWNER,
      role: "editor",
      createdBy: newOwner,
      createdAt: new Date().toISOString(),
    });

    const undone = await asOwner(() =>
      undoContentImport.run({ importId: applied.importId }),
    );
    expect(undone.trashedIds).toEqual([id]);
    const [page] = await importedChildren();
    expect(page.trashedAt).toEqual(expect.any(String));
  });

  it("refuses when an imported page was edited after the import", async () => {
    const applied = await importGuide();
    await getDb()
      .update(schema.documents)
      .set({ content: "Rewritten by hand." })
      .where(eq(schema.documents.id, applied.pages[0].id!));

    await expect(
      asOwner(() => undoContentImport.run({ importId: applied.importId })),
    ).rejects.toMatchObject({
      errorCode: "IMPORT_PAGE_CHANGED",
      details: { documentIds: [applied.pages[0].id] },
    });
    const [page] = await importedChildren();
    expect(page.trashedAt).toBeNull();
  });

  it("refuses when an imported page was moved, re-described, or given a child page", async () => {
    const described = await importGuide();
    await getDb()
      .update(schema.documents)
      .set({ description: "Added later." })
      .where(eq(schema.documents.id, described.pages[0].id!));
    await expect(
      asOwner(() => undoContentImport.run({ importId: described.importId })),
    ).rejects.toMatchObject({ errorCode: "IMPORT_PAGE_CHANGED" });

    const moved = await importGuide();
    await getDb()
      .update(schema.documents)
      .set({ parentId: null })
      .where(eq(schema.documents.id, moved.pages[0].id!));
    await expect(
      asOwner(() => undoContentImport.run({ importId: moved.importId })),
    ).rejects.toMatchObject({ errorCode: "IMPORT_PAGE_CHANGED" });

    const nested = await importGuide();
    const child = await asOwner(() =>
      createDocument.run({
        title: "My own notes",
        parentId: nested.pages[0].id!,
      }),
    );
    await expect(
      asOwner(() => undoContentImport.run({ importId: nested.importId })),
    ).rejects.toMatchObject({
      errorCode: "IMPORT_PAGE_CHANGED",
      details: { documentIds: [nested.pages[0].id] },
    });
    const [kept] = await getDb()
      .select()
      .from(schema.documents)
      .where(eq(schema.documents.id, child.id));
    expect(kept.trashedAt).toBeNull();
  });

  it("refuses a caller without access to the imported pages", async () => {
    const applied = await importGuide();
    await expect(
      runWithRequestContext({ userEmail: "someone-else@example.com" }, () =>
        undoContentImport.run({ importId: applied.importId }),
      ),
    ).rejects.toThrow();
    const [page] = await importedChildren();
    expect(page.trashedAt).toBeNull();
  });
});

describe("permanent delete", () => {
  it("removes the import record and the original file", async () => {
    const applied = await asOwner(() =>
      importContent.run({
        files: guideFiles("/uploads/diagram.png"),
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const id = applied.pages[0].id!;
    await deleteDocumentRecursive(getDb(), id, OWNER);

    expect(
      await getDb()
        .select()
        .from(schema.documentImports)
        .where(eq(schema.documentImports.documentId, id)),
    ).toEqual([]);
    expect(blobs.delete).toHaveBeenCalledWith(
      expect.objectContaining({ provider: "test" }),
    );
  });
});

describe("wiki links", () => {
  it("links to pages already in the space by title, imported file name or alias", async () => {
    const first = await asOwner(() =>
      importContent.run({
        files: [
          {
            name: "Roadmap file.md",
            text: "---\ntitle: The Roadmap\naliases: [Plan B]\n---\n\nThe plan.\n",
          },
        ],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const [roadmap] = first.pages;
    assert(roadmap);
    const roadmapId = roadmap.id;
    assert(roadmapId);
    expect(
      (
        await getDb()
          .select({ name: schema.pageNames.name, kind: schema.pageNames.kind })
          .from(schema.pageNames)
          .where(eq(schema.pageNames.documentId, roadmapId))
      ).sort((a, b) => a.name.localeCompare(b.name)),
    ).toEqual([
      { name: "Plan B", kind: "alias" },
      { name: "Roadmap file", kind: "file" },
    ]);
    const inboxId = `${PARENT_ID}-inbox`;
    await asOwner(() =>
      createDocument.run({ id: inboxId, title: "Inbox", parentId: PARENT_ID }),
    );

    const today = [
      "[[roadmap file]], [[plan b]] and [[The Roadmap#Goals]].",
      "",
      "Then [[Inbox]], and later [[Someday]].",
    ].join("\n");
    const preview = await asOwner(() =>
      importContent.run({
        files: [{ name: "Today.md", text: today }],
        parentId: PARENT_ID,
        dryRun: true,
      }),
    );
    expect(preview.pages[0].notes).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "wiki-link-not-in-content",
          count: 1,
          samples: ["Someday"],
        }),
      ]),
    );

    const applied = await asOwner(() =>
      importContent.run({
        files: [{ name: "Today.md", text: today }],
        parentId: PARENT_ID,
        dryRun: false,
      }),
    );
    const [appliedPage] = applied.pages;
    assert(appliedPage);
    const appliedId = appliedPage.id;
    assert(appliedId);
    const [page] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, appliedId));
    expect(page.content).toContain(`[roadmap file](/page/${roadmapId})`);
    expect(page.content).toContain(`[plan b](/page/${roadmapId})`);
    expect(page.content).toContain(`(/page/${roadmapId}#Goals)`);
    expect(page.content).toContain(`[Inbox](/page/${inboxId})`);
    expect(page.content).toContain("[Someday](/wiki/Someday)");

    await deleteDocumentRecursive(getDb(), roadmapId, OWNER);
    expect(
      await getDb()
        .select()
        .from(schema.pageNames)
        .where(eq(schema.pageNames.documentId, roadmapId)),
    ).toEqual([]);
  });

  const PERSON = { caller: "frontend" as const, userEmail: OWNER };
  const AGENT = { caller: "tool" as const, userEmail: OWNER };

  async function bodyOf(id: string) {
    const [page] = await getDb()
      .select({ content: schema.documents.content })
      .from(schema.documents)
      .where(eq(schema.documents.id, id));
    return page.content;
  }

  async function importOne(name: string, text: string) {
    const applied = await asOwner(() =>
      importContent.run(
        { files: [{ name, text }], parentId: PARENT_ID, dryRun: false },
        PERSON,
      ),
    );
    const id = applied.pages[0]?.id;
    assert(id);
    return id;
  }

  it("WL-6: greyed links connect when their page is created, renamed into the name, imported or named", async () => {
    const waitingId = await importOne(
      "Waiting.md",
      "[[Arrives later]], [[Renamed in]], [[Imported note]] and [[Alias name#Goals]].\n",
    );
    expect(await bodyOf(waitingId)).toContain(
      "[Arrives later](/wiki/Arrives%20later)",
    );

    recordChangeSpy.mockClear();
    const created = await asOwner(() =>
      createDocument.run(
        { title: "Arrives later", parentId: PARENT_ID },
        PERSON,
      ),
    );
    expect(await bodyOf(waitingId)).toContain(
      `[Arrives later](/page/${created.id})`,
    );
    expect(recordChangeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        source: "action",
        key: "edit-document",
        resourceType: "document",
        resourceId: waitingId,
      }),
    );

    const draft = await asOwner(() =>
      createDocument.run({ title: "Draft", parentId: PARENT_ID }, PERSON),
    );
    await asOwner(() =>
      updateDocument.run({ id: draft.id, title: "Renamed in" }, PERSON),
    );
    expect(await bodyOf(waitingId)).toContain(
      `[Renamed in](/page/${draft.id})`,
    );

    const importedId = await importOne("Imported note.md", "Arrived.\n");
    expect(await bodyOf(waitingId)).toContain(
      `[Imported note](/page/${importedId})`,
    );

    const named = await asOwner(() =>
      createDocument.run({ title: "Plans", parentId: PARENT_ID }, PERSON),
    );
    expect(
      await asOwner(() =>
        setPageNames.run({ id: named.id, names: ["Alias name"] }, PERSON),
      ),
    ).toEqual({
      names: ["Alias name"],
      connected: { pages: 1, links: 1 },
    });
    const connected = await bodyOf(waitingId);
    expect(connected).toContain(`(/page/${named.id}#Goals)`);
    expect(connected).not.toContain("/wiki/");
  });

  it("WL-6: a link stays greyed while two pages answer to its name, agents can't edit its page, or a file feeds it", async () => {
    const waitingId = await importOne(
      "Still waiting.md",
      "[[Twin page]], [[Locked out]] and [[Locked anyway]]\n",
    );
    await asOwner(() =>
      createDocument.run({ title: "Twin page", parentId: PARENT_ID }),
    );
    await asOwner(() =>
      createDocument.run({ title: "Twin page", parentId: PARENT_ID }, PERSON),
    );
    expect(await bodyOf(waitingId)).toContain("[Twin page](/wiki/Twin%20page)");

    await getDb()
      .update(schema.documents)
      .set({ agentTextLocked: 1 })
      .where(eq(schema.documents.id, waitingId));
    await asOwner(() =>
      createDocument.run({ title: "Locked out", parentId: PARENT_ID }, AGENT),
    );
    expect(await bodyOf(waitingId)).toContain(
      "[Locked out](/wiki/Locked%20out)",
    );
    await asOwner(() =>
      createDocument.run(
        { title: "Locked anyway", parentId: PARENT_ID },
        PERSON,
      ),
    );
    expect(await bodyOf(waitingId)).toContain(
      "[Locked anyway](/wiki/Locked%20anyway)",
    );

    const syncedId = await importOne("Synced copy.md", "[[Synced target]]\n");
    await getDb()
      .update(schema.documents)
      .set({
        sourceMode: "local-files",
        sourceKind: "file",
        sourcePath: "Synced copy.md",
      })
      .where(eq(schema.documents.id, syncedId));
    await asOwner(() =>
      createDocument.run(
        { title: "Synced target", parentId: PARENT_ID },
        PERSON,
      ),
    );
    expect(await bodyOf(syncedId)).toContain(
      "[Synced target](/wiki/Synced%20target)",
    );
  });

  it("WL-9: an agent's Markdown gets wiki-link handling when it asks, with the names it gives", async () => {
    const target = await asOwner(() =>
      createDocument.run({ title: "Known target", parentId: PARENT_ID }, AGENT),
    );
    const page = await asOwner(() =>
      createDocument.run(
        {
          title: "Agent page",
          parentId: PARENT_ID,
          content:
            "See [[Known target]], [[Nowhere yet]] and `[[Known target]]`.",
          wikiLinks: true,
          names: ["agent-page-file", "Agent alias"],
        },
        AGENT,
      ),
    );
    expect(await bodyOf(page.id)).toBe(
      `See [Known target](/page/${target.id}), [Nowhere yet](/wiki/Nowhere%20yet) and \`[[Known target]]\`.`,
    );
    expect(
      (
        await getDb()
          .select({ name: schema.pageNames.name })
          .from(schema.pageNames)
          .where(eq(schema.pageNames.documentId, page.id))
      )
        .map((row) => row.name)
        .sort(),
    ).toEqual(["Agent alias", "agent-page-file"]);

    const plain = await asOwner(() =>
      createDocument.run(
        {
          title: "Plain",
          parentId: PARENT_ID,
          content: "Leave [[Known target]] alone.",
        },
        AGENT,
      ),
    );
    expect(await bodyOf(plain.id)).toBe("Leave [[Known target]] alone.");

    const edit = {
      id: page.id,
      baseRevision: page.revision,
      idempotencyKey: "wiki-links-edit",
      find: "See ",
      replace: "Also [[agent-page-file]] and [[Nowhere yet]]. See ",
      wikiLinks: true,
    };
    await asOwner(() => editDocument.run(edit, AGENT));
    expect(await bodyOf(page.id)).toContain(
      `Also [agent-page-file](/page/${page.id}) and [Nowhere yet](/wiki/Nowhere%20yet). See`,
    );

    await asOwner(() =>
      createDocument.run({ title: "Nowhere yet", parentId: PARENT_ID }, AGENT),
    );
    expect(await bodyOf(page.id)).not.toContain("/wiki/");
    await expect(
      asOwner(() => editDocument.run(edit, AGENT)),
    ).resolves.toMatchObject({
      receipt: { idempotency: { result: "replayed" } },
    });
  });
});

describe("import-content over MCP", () => {
  // MCP sends a write's whole result only when the action declares it, so an
  // outside agent sees the notes, skipped files and import ID the dialog does.
  async function connectOwner() {
    const actions = loadActionsFromStaticRegistry({
      "import-content": await import("./import-content.js"),
    });
    const server = await createMCPServerForRequest(
      {
        name: "Content",
        appId: "content",
        description: "Agent-Native Content",
        version: "1.0.0-test",
        actions,
        productionActions: actions,
        builtinCrossAppTools: false,
        externalAgents: { writes: "allowlisted" },
      },
      {
        userEmail: OWNER,
        orgId: null,
        orgDomain: undefined,
        oauthScopes: ["mcp:read", "mcp:write"],
      },
      {
        origin: "http://content.test",
        transport: "http",
        inlineMcpApps: false,
      },
    );
    const [clientTransport, serverTransport] =
      InMemoryTransport.createLinkedPair();
    const client = new Client({
      name: "import-content-test",
      version: "1.0.0",
    });
    await Promise.all([
      client.connect(clientTransport),
      server.connect(serverTransport),
    ]);
    return {
      client,
      close: () => Promise.all([client.close(), server.close()]),
    };
  }

  it("returns each page's notes, the skipped files and the import ID that undo takes", async () => {
    const { client, close } = await connectOwner();
    try {
      const { tools } = await client.listTools();
      expect(
        tools.find((tool: { name: string }) => tool.name === "import-content")
          ?.outputSchema,
      ).toMatchObject({ type: "object" });

      const files = [
        { name: "notes.md", text: "# Notes\n\nSee [the FAQ](./faq.md).\n" },
        { name: "notes.docx" },
      ];
      const call = async (dryRun: boolean) => {
        const result = await client.callTool({
          name: "import-content",
          arguments: { files, parentId: PARENT_ID, dryRun },
        });
        expect(result.isError, JSON.stringify(result.content)).not.toBe(true);
        return result.structuredContent as unknown as ImportContentResult;
      };
      const expectReport = (report: ImportContentResult) => {
        expect(report.importId).toMatch(/^import-/);
        expect(report.pages).toHaveLength(1);
        expect(report.pages[0].notes).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              kind: "link-target-not-imported",
              samples: ["faq.md"],
            }),
          ]),
        );
        expect(report.pages[0].coverage).toMatchObject({
          sourceCharacters: expect.any(Number),
        });
        expect(report.skipped).toEqual([
          { name: "notes.docx", reason: "unsupported-format", format: "docx" },
        ]);
      };

      const preview = await call(true);
      expectReport(preview);
      expect(preview.pages[0].id).toBeNull();
      expect(await importedChildren()).toEqual([]);

      const applied = await call(false);
      expectReport(applied);
      const pageId = applied.pages[0].id;
      expect(pageId).toEqual(expect.any(String));
      expect((await importedChildren()).map((page) => page.id)).toEqual([
        pageId,
      ]);

      const undone = await asOwner(() =>
        undoContentImport.run({ importId: applied.importId }),
      );
      expect(undone.trashedIds).toEqual([pageId]);
    } finally {
      await close();
    }
  });
});
