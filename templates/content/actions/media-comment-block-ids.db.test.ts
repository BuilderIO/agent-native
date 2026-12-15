import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { blocksFieldTreeShape } from "../shared/blocks-field-identity.js";
import { derivedCommentAnchorBlockId } from "../shared/comment-block-anchor.js";
import { nfmToDoc, type PMNode } from "../shared/nfm.js";

// guard:allow-unscoped — isolated PGlite fixtures read exact rows.

vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));
vi.mock("../server/lib/comment-notifications.js", () => ({
  notifyDocumentComment: vi.fn(async () => false),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `content-media-comment-block-ids-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "media-owner@example.com";
const PNG = "https://example.com/painting.png";
const NEW_PNG = "https://example.com/painting-v2.png";
const MP3 = "https://example.com/memo.mp3";
const L = (...lines: string[]) => lines.join("\n");
const PAGE = L(
  "Intro",
  `![First](${PNG})`,
  `![Second](${PNG})`,
  `<audio src="${MP3}"></audio>`,
);

let createDatabase: typeof import("./create-content-database.js").default;
let getDatabase: typeof import("./get-content-database.js").default;
let createRow: typeof import("./add-database-item.js").default;
let setProperty: typeof import("./set-document-property.js").default;
let updateDocument: typeof import("./update-document.js").default;
let getDocument: typeof import("./get-document.js").default;
let getBodyBlockIds: typeof import("./get-body-block-ids.js").default;
let addComment: typeof import("./add-comment.js").default;
let removeRows: typeof import("./remove-database-items.js").default;
let deleteBlocksFieldIdentity: typeof import("./_blocks-field-identity.js").deleteBlocksFieldIdentity;
let bodyBlocksPropertyIds: typeof import("./_body-block-fields.js").bodyBlocksPropertyIds;
let getDb: typeof import("../server/db/index.js").getDb;
let findDocumentComment: typeof import("../server/lib/document-comment-store.js").findDocumentComment;
let prepareDocumentComments: typeof import("../server/lib/document-comment-store.js").prepareDocumentComments;
let schema: typeof import("../server/db/schema.js");

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  createDatabase = (await import("./create-content-database.js")).default;
  getDatabase = (await import("./get-content-database.js")).default;
  createRow = (await import("./add-database-item.js")).default;
  setProperty = (await import("./set-document-property.js")).default;
  updateDocument = (await import("./update-document.js")).default;
  getDocument = (await import("./get-document.js")).default;
  getBodyBlockIds = (await import("./get-body-block-ids.js")).default;
  addComment = (await import("./add-comment.js")).default;
  removeRows = (await import("./remove-database-items.js")).default;
  ({ deleteBlocksFieldIdentity } = await import("./_blocks-field-identity.js"));
  ({ bodyBlocksPropertyIds } = await import("./_body-block-fields.js"));
  ({ findDocumentComment, prepareDocumentComments } =
    await import("../server/lib/document-comment-store.js"));
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  await (await import("../server/plugins/db.js")).default(undefined as never);
}, 60_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

function as<T>(run: () => Promise<T>) {
  return runWithRequestContext({ userEmail: OWNER }, run);
}

type CommentArgs = Parameters<typeof addComment.run>[0];
type RunContext = NonNullable<Parameters<typeof addComment.run>[1]>;
const byCaller = (args: CommentArgs, caller: RunContext["caller"]) =>
  as(() => addComment.run(args, { caller }));
const byPerson = (args: CommentArgs) => byCaller(args, "frontend");
const byAgent = (args: CommentArgs) => byCaller(args, "mcp");

async function readIds(documentId: string) {
  const { ids } = await as(() => getBodyBlockIds.run({ documentId }));
  if (!ids) throw new Error("Expected the page to have block ids.");
  return ids.idsByPath;
}

function idAt(idsByPath: Record<string, string>, path: string) {
  const id = idsByPath[path];
  if (!id) throw new Error(`Expected a block id at ${path}.`);
  return id;
}

async function rowPage(markdown: string) {
  const created = await as(() =>
    createDatabase.run({ title: "Media comment fixture" }),
  );
  const databaseId = created.database.id;
  const initial = await as(() => getDatabase.run({ databaseId }));
  if (!("database" in initial) || !initial.mutationContract) {
    throw new Error("Fixture database has no mutation contract.");
  }
  const contract = initial.mutationContract;
  const primary = contract.properties.find((p) => p.type === "blocks");
  if (!primary) throw new Error("Fixture database has no Blocks property.");
  const row = await as(() =>
    createRow.run({
      target: contract.target,
      expectedSchemaRevision: contract.schemaRevision,
      idempotencyKey: `create-row-${databaseId}`,
      title: "Paintings",
    }),
  );
  const documentId = row.receipt.row.documentId;
  await as(() =>
    setProperty.run({
      databaseId,
      documentId,
      propertyId: primary.id,
      value: markdown,
      expectedBlocksFieldRevision: 0,
    }),
  );
  return {
    databaseId,
    itemId: row.receipt.row.itemId,
    documentId,
    idsByPath: await readIds(documentId),
  };
}

function save(
  documentId: string,
  content: string,
  idsByPath: Record<string, string>,
) {
  const shape = blocksFieldTreeShape(nfmToDoc(content) as PMNode);
  return as(() =>
    updateDocument.run({
      id: documentId,
      content,
      editorBlockIds: { shape, idsByPath },
    }),
  );
}

async function storedAnchor(commentId: string) {
  const shown = await findDocumentComment(getDb(), commentId);
  const copies = await getDb()
    .select({
      blockId: schema.documentComments.blockId,
      blockType: schema.documentComments.blockType,
    })
    .from(schema.documentComments)
    .where(eq(schema.documentComments.id, commentId));
  expect(copies.at(0)).toEqual({
    blockId: shown?.blockId,
    blockType: shown?.blockType,
  });
  return shown;
}

async function storedBlockId(commentId: string) {
  return (await storedAnchor(commentId))?.blockId;
}

describe("an agent and a page's images and audio", () => {
  it("lists each image's and audio clip's table id when an agent reads the page", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const read = await as(() =>
      getDocument.run({ id: documentId }, { caller: "mcp" }),
    );
    expect(read.mediaBlocks).toEqual([
      {
        blockId: idAt(idsByPath, "1"),
        blockType: "image",
        src: PNG,
        label: "First",
      },
      {
        blockId: idAt(idsByPath, "2"),
        blockType: "image",
        src: PNG,
        label: "Second",
      },
      { blockId: idAt(idsByPath, "3"), blockType: "audio", src: MP3 },
    ]);
    const editor = await as(() =>
      getDocument.run({ id: documentId }, { caller: "frontend" }),
    );
    expect(editor.mediaBlocks).toBeUndefined();
  });

  it("lists on each page of a long body only the images that page shows", async () => {
    const lines = Array.from({ length: 200 }, (_, index) => [
      `![Plate ${index}](https://example.com/plate-${index}.png)`,
      "A line of notes about this plate. ".repeat(4),
    ]).flat();
    const { documentId } = await rowPage(L(...lines));
    const first = await as(() =>
      getDocument.run(
        { id: documentId },
        { caller: "mcp", userEmail: OWNER, maxResultChars: 20_000 },
      ),
    );
    expect(first.contentPage?.nextOffset).toBeGreaterThan(0);
    const listed = first.mediaBlocks ?? [];
    expect(listed.length).toBeGreaterThan(0);
    expect(listed.length).toBeLessThan(200);
    for (const block of listed) expect(first.content).toContain(block.src);
  });

  it("lists a file's copy only on the page that shows it", async () => {
    const notes = Array.from(
      { length: 200 },
      (_, index) => `Note ${index}: ${"plates and frames ".repeat(8)}`,
    );
    const { documentId, idsByPath } = await rowPage(
      L(`![Top](${PNG})`, ...notes, `![Bottom](${PNG})`),
    );
    const read = (offset?: number) =>
      as(() =>
        getDocument.run(
          offset === undefined
            ? { id: documentId }
            : { id: documentId, offset },
          { caller: "mcp", userEmail: OWNER, maxResultChars: 20_000 },
        ),
      );
    let page = await read();
    expect(page.mediaBlocks?.map((block) => block.blockId)).toEqual([
      idAt(idsByPath, "0"),
    ]);
    while (page.contentPage?.nextOffset !== undefined) {
      page = await read(page.contentPage.nextOffset);
    }
    expect(page.mediaBlocks?.map((block) => block.blockId)).toEqual([
      idAt(idsByPath, "201"),
    ]);
  });

  it("starts an agent's thread on an image by its table id", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const blockId = idAt(idsByPath, "2");
    const created = await byAgent({
      documentId,
      content: "Brighter?",
      blockId,
    });
    expect(await storedAnchor(created.id)).toMatchObject({
      blockId,
      blockType: "image",
    });
  });

  it("still tells an agent an id derived from the file isn't one to comment by", async () => {
    const { documentId } = await rowPage(PAGE);
    await expect(
      byAgent({
        documentId,
        content: "Brighter?",
        blockId: derivedCommentAnchorBlockId("image", PNG, 0),
      }),
    ).rejects.toMatchObject({
      statusCode: 400,
      errorCode: "comment_block_id_unsaved",
    });
  });
});

describe("a thread on an image or audio clip as the page changes", () => {
  it("stays on its image's table id when the image's file is replaced", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const blockId = idAt(idsByPath, "1");
    const created = await byPerson({
      documentId,
      content: "Love the light",
      blockId,
    });
    await save(
      documentId,
      L(
        "Intro",
        `![First](${NEW_PNG})`,
        `![Second](${PNG})`,
        `<audio src="${MP3}"></audio>`,
      ),
      idsByPath,
    );
    expect(await storedBlockId(created.id)).toBe(blockId);
    expect(idAt(await readIds(documentId), "1")).toBe(blockId);
  });

  it("moves an older thread onto the table id of the copy it showed on", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const created = await byPerson({
      documentId,
      content: "This copy, not the first",
      blockId: derivedCommentAnchorBlockId("image", PNG, 1),
    });
    const second = idAt(idsByPath, "2");
    await save(
      documentId,
      L("Intro", `![Second](${PNG})`, `<audio src="${MP3}"></audio>`),
      { "0": idAt(idsByPath, "0"), "1": second, "2": idAt(idsByPath, "3") },
    );
    expect(await storedBlockId(created.id)).toBe(second);
    expect(idAt(await readIds(documentId), "1")).toBe(second);
  });

  it("moves an older thread onto its table id in the save that replaces its file", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const created = await byPerson({
      documentId,
      content: "Trim the start",
      blockId: derivedCommentAnchorBlockId("audio", MP3, 0),
    });
    await save(
      documentId,
      L(
        "Intro",
        `![First](${PNG})`,
        `![Second](${PNG})`,
        '<audio src="https://example.com/memo-v2.mp3"></audio>',
      ),
      idsByPath,
    );
    expect(await storedBlockId(created.id)).toBe(idAt(idsByPath, "3"));
    expect(idAt(await readIds(documentId), "3")).toBe(idAt(idsByPath, "3"));
  });

  it("moves an older thread the shared comment storage hasn't copied yet", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const id = randomUUID();
    const now = new Date().toISOString();
    await getDb()
      .insert(schema.documentComments)
      .values({
        id,
        ownerEmail: OWNER,
        documentId,
        threadId: id,
        content: "Copied later",
        authorEmail: OWNER,
        blockId: derivedCommentAnchorBlockId("image", PNG, 1),
        blockType: "image",
        createdAt: now,
        updatedAt: now,
      });
    await save(documentId, `${PAGE}\nMore`, idsByPath);
    await prepareDocumentComments(documentId);
    expect(await storedBlockId(id)).toBe(idAt(idsByPath, "2"));
  });

  it("replays a person's retried thread after a save moved it onto the table id", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const submission = {
      documentId,
      content: "Brighter, please",
      blockId: derivedCommentAnchorBlockId("image", PNG, 1),
      clientOperationId: randomUUID(),
    };
    const created = await byPerson(submission);
    await save(documentId, `${PAGE}\nMore`, idsByPath);
    expect(await storedBlockId(created.id)).toBe(idAt(idsByPath, "2"));
    expect(await byPerson(submission)).toMatchObject({
      id: created.id,
      replayed: true,
    });
  });

  it("refuses a retry naming another copy's derived id after a save moved the thread", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const submission = {
      documentId,
      content: "This copy",
      blockId: derivedCommentAnchorBlockId("image", PNG, 1),
      clientOperationId: randomUUID(),
    };
    await byPerson(submission);
    await save(documentId, `${PAGE}\nMore`, idsByPath);
    await expect(
      byPerson({
        ...submission,
        blockId: derivedCommentAnchorBlockId("image", PNG, 0),
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "comment_submission_conflict",
    });
  });

  it("moves a thread back onto its derived id when the body's block table is deleted", async () => {
    const { documentId, idsByPath } = await rowPage(PAGE);
    const created = await byAgent({
      documentId,
      content: "Is this the final crop?",
      blockId: idAt(idsByPath, "2"),
    });
    const [propertyId] = await bodyBlocksPropertyIds(documentId);
    if (!propertyId) throw new Error("Expected the page to have a body field.");
    await deleteBlocksFieldIdentity({ db: getDb(), documentId, propertyId });
    expect(await storedBlockId(created.id)).toBe(
      derivedCommentAnchorBlockId("image", PNG, 1),
    );
  });

  it("keeps a thread on its table id when the page leaves a collection its body isn't in", async () => {
    const { databaseId, itemId, documentId, idsByPath } = await rowPage(PAGE);
    const blockId = idAt(idsByPath, "2");
    const created = await byAgent({
      documentId,
      content: "Is this the final crop?",
      blockId,
    });
    await as(() => removeRows.run({ databaseId, itemIds: [itemId] }));
    expect(await storedBlockId(created.id)).toBe(blockId);
  });

  it("leaves a thread on a page with no block table on its derived id", async () => {
    const documentId = "media-plain-page";
    await getDb().insert(schema.documents).values({
      id: documentId,
      ownerEmail: OWNER,
      title: "Plain",
      content: PAGE,
    });
    const blockId = derivedCommentAnchorBlockId("image", PNG, 0);
    const created = await byPerson({ documentId, content: "Hm", blockId });
    await as(() =>
      updateDocument.run({ id: documentId, content: `${PAGE}\nMore` }),
    );
    expect(await storedBlockId(created.id)).toBe(blockId);
  });
});
