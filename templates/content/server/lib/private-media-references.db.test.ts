import assert from "node:assert/strict";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec, withDbExec, type DbExec } from "@agent-native/core/db";
import {
  privateMedia,
  privateMediaStore,
} from "@agent-native/core/private-media";
import {
  createScopedAgentAccessGrant,
  runWithRequestContext,
} from "@agent-native/core/server";
import { and, eq } from "drizzle-orm";
import { H3 } from "h3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { DOCUMENT_AGENT_RESOURCE_KIND } from "../../shared/agent-readable.js";
import { runAsPersonalUser } from "../test-support/personal-user.js";

const owners = vi.hoisted(() => new Map<string, string>());
const redirects = vi.hoisted(() => new Set<string>());
const session = vi.hoisted(() => ({ email: "" }));
vi.mock("@agent-native/core/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@agent-native/core/server")>()),
  getSession: async () => (session.email ? { email: session.email } : null),
}));
vi.mock("@agent-native/core/private-media", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/core/private-media")
  >()),
  ownsPrivateMedia: async (id: string, email: string | null | undefined) =>
    !!email && owners.get(id) === email.trim().toLowerCase(),
  openPrivateMediaForAuthorizedReader: async (id: string) => {
    const ownerEmail = owners.get(id);
    if (!ownerEmail) return null;
    const svg = id.startsWith("5");
    const media = {
      id,
      ownerEmail,
      orgId: null,
      mimeType: svg ? "image/svg+xml" : "image/png",
      filename: null,
      size: 3,
      createdAt: 0,
    };
    return redirects.has(id)
      ? { kind: "redirect", media, url: "https://storage.test/signed" }
      : { kind: "bytes", media, data: new Uint8Array([1, 2, 3]) };
  },
}));
vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `content-private-media-${process.pid}-${Date.now()}.pglite`,
);
const OWNER = "media-owner@example.test";
const SHARED = "media-shared@example.test";
const OTHER = "media-other@example.test";

let db: ReturnType<typeof import("../db/index.js").getDb>;
let drizzleOverExec: typeof import("../db/exec.js").drizzleOverExec;
let schema: typeof import("../db/schema.js");
let refs: typeof import("./private-media-references.js");
let updateDocumentAction: typeof import("../../actions/update-document.js").default;
let editDocumentAction: typeof import("../../actions/edit-document.js").default;
let getDocumentAction: typeof import("../../actions/get-document.js").default;
let readMedia: H3["request"];
let count = 0;

function mediaId(prefix = "1") {
  const n = String(++count).padStart(11, "0");
  return `${prefix}1111111-1111-4111-8111-${prefix}${n}`;
}

/** Records an upload where binding reads it and where the route's mocks do. */
async function uploaded(id: string, ownerEmail: string) {
  owners.set(id, ownerEmail);
  await db.insert(privateMedia).values({
    id,
    ownerEmail,
    mimeType: "image/png",
    size: 3,
    sha256: "0",
    blobHandleJson: "{}",
    createdAt: 0,
  });
}

function body(...ids: string[]) {
  return ids.map((id) => `![](/api/private-media/${id})`).join("\n\n");
}

async function document(
  options: {
    ownerEmail?: string;
    visibility?: "private" | "public";
    content?: string;
    spaceId?: string;
  } = {},
) {
  const id = `private-media-doc-${++count}`;
  await db.insert(schema.documents).values({
    id,
    ownerEmail: options.ownerEmail ?? OWNER,
    orgId: null,
    spaceId: options.spaceId ?? null,
    title: "Media test",
    content: options.content ?? "",
    visibility: options.visibility ?? "private",
  });
  return id;
}

async function share(documentId: string, principalId = SHARED) {
  await db.insert(schema.documentShares).values({
    id: `private-media-share-${++count}`,
    resourceId: documentId,
    principalType: "user",
    principalId,
    role: "viewer",
    createdBy: OWNER,
  });
}

async function references(documentId: string, id: string) {
  return db
    .select()
    .from(schema.privateMediaReferences)
    .where(
      and(
        eq(schema.privateMediaReferences.documentId, documentId),
        eq(schema.privateMediaReferences.mediaId, id),
      ),
    );
}

/** A Files & media value and a Blocks field kept apart from the body. */
/** A property of a collection `documentId` belongs to, and its writers. */
async function outsideBody(documentId: string, type = "files_media") {
  const databaseId = `private-media-db-${++count}`;
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail: OWNER,
    documentId: await document(),
  });
  const membershipId = `private-media-item-${++count}`;
  await db.insert(schema.contentDatabaseItems).values({
    id: membershipId,
    ownerEmail: OWNER,
    databaseId,
    documentId,
  });
  const id = `private-media-property-${++count}`;
  await db.insert(schema.documentPropertyDefinitions).values({
    id,
    ownerEmail: OWNER,
    databaseId,
    name: type,
    type,
  });
  return {
    leaveCollection: async () => {
      await db
        .delete(schema.contentDatabaseItems)
        .where(eq(schema.contentDatabaseItems.id, membershipId));
    },
    setValue: async (valueJson: string) => {
      await db
        .delete(schema.documentPropertyValues)
        .where(
          and(
            eq(schema.documentPropertyValues.documentId, documentId),
            eq(schema.documentPropertyValues.propertyId, id),
          ),
        );
      await db.insert(schema.documentPropertyValues).values({
        id: `private-media-value-${++count}`,
        ownerEmail: OWNER,
        documentId,
        propertyId: id,
        valueJson,
      });
    },
    setField: async (content: string) => {
      await db
        .delete(schema.documentBlockFieldContents)
        .where(
          and(
            eq(schema.documentBlockFieldContents.documentId, documentId),
            eq(schema.documentBlockFieldContents.propertyId, id),
          ),
        );
      await db.insert(schema.documentBlockFieldContents).values({
        id: `private-media-field-${++count}`,
        ownerEmail: OWNER,
        documentId,
        propertyId: id,
        content,
      });
    },
  };
}

function canRead(id: string, userEmail?: string) {
  return runWithRequestContext(userEmail ? { userEmail } : {}, () =>
    refs.canReadPrivateMediaThroughDocument(id),
  );
}

function save(documentId: string, content: string, userEmail = OWNER) {
  return runAsPersonalUser(userEmail, () =>
    refs.syncPrivateMediaReferences(db, {
      documentId,
      after: content,
      userEmail,
    }),
  );
}

async function get(id: string, email = "", search = "") {
  session.email = email;
  try {
    return await readMedia(`http://content.test/media/${id}${search}`);
  } finally {
    session.email = "";
  }
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const module = await import("../db/index.js");
  db = module.getDb();
  schema = module.schema;
  drizzleOverExec = (await import("../db/exec.js")).drizzleOverExec;
  refs = await import("./private-media-references.js");
  updateDocumentAction = (await import("../../actions/update-document.js"))
    .default;
  editDocumentAction = (await import("../../actions/edit-document.js")).default;
  getDocumentAction = (await import("../../actions/get-document.js")).default;
  const plugin = (await import("../plugins/db.js")).default;
  await plugin(undefined as never);
  await privateMediaStore.ready();
  const route = (await import("../routes/api/private-media/[id].get.js"))
    .default;
  const contextRoute = (
    await import("../routes/api/document-agent-context.json.get.js")
  ).default;
  const app = new H3();
  app.get("/media/:id", route);
  app.get("/context", contextRoute);
  readMedia = app.request.bind(app);
}, 60_000);

afterAll(() => rmSync(TEST_DB_PATH, { recursive: true, force: true }));

describe("private media references", () => {
  it("serves an image to the page's readers and refuses everyone else alike", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const page = await document({ content });
    await share(page);
    await save(page, content);
    expect(await references(page, id)).toHaveLength(1);

    await expect(canRead(id, OWNER)).resolves.toBe(true);
    await expect(canRead(id, SHARED)).resolves.toBe(true);
    await expect(canRead(id, OTHER)).resolves.toBe(false);
    await expect(canRead(id)).resolves.toBe(false);

    const shared = await get(id, SHARED);
    expect(shared.status).toBe(200);
    expect(new Uint8Array(await shared.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect(shared.headers.get("content-type")).toBe("image/png");
    expect(shared.headers.get("cache-control")).toBe("private, no-store");
    expect(shared.headers.get("x-content-type-options")).toBe("nosniff");

    const outsider = await get(id, OTHER);
    const anonymous = await get(id);
    const unknown = await get(mediaId(), SHARED);
    const malformed = await get("not-an-id", SHARED);
    for (const response of [outsider, anonymous, unknown, malformed]) {
      expect(response.status).toBe(404);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    }
  });

  it("does not bind an image ID the saver cannot already see", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    await document({ content: body(id) });
    const content = body(id);
    const forged = await document({ ownerEmail: OTHER, content });
    await save(forged, content, OTHER);
    expect(await references(forged, id)).toHaveLength(0);
    await expect(canRead(id, OTHER)).resolves.toBe(false);
  });

  it("lets a reader copy an image they can see into their own page", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const source = await document({ content });
    await share(source);
    await save(source, content);

    const copy = await document({ ownerEmail: SHARED, content });
    await share(copy, OTHER);
    await save(copy, content, SHARED);
    expect(await references(copy, id)).toHaveLength(1);
    await expect(canRead(id, OTHER)).resolves.toBe(true);
  });

  it("stops serving when the page drops the link or goes to Trash, and resumes on restore", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const page = await document({ content });
    await share(page);
    await save(page, content);

    await db
      .update(schema.documents)
      .set({ content: "Edited" })
      .where(eq(schema.documents.id, page));
    await expect(canRead(id, SHARED)).resolves.toBe(false);
    expect((await get(id, SHARED)).status).toBe(404);

    await db
      .update(schema.documents)
      .set({ content })
      .where(eq(schema.documents.id, page));
    await expect(canRead(id, SHARED)).resolves.toBe(true);

    await db
      .update(schema.documents)
      .set({ trashedAt: new Date().toISOString() })
      .where(eq(schema.documents.id, page));
    await expect(canRead(id, SHARED)).resolves.toBe(false);
  });

  it("stops serving when the collection holding the page is deleted", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const collectionPage = await document();
    const item = await document({ content });
    await share(item);
    await save(item, content);
    await expect(canRead(id, SHARED)).resolves.toBe(true);

    const databaseId = `private-media-db-${++count}`;
    await db.insert(schema.contentDatabases).values({
      id: databaseId,
      ownerEmail: OWNER,
      documentId: collectionPage,
    });
    await db.insert(schema.contentDatabaseItems).values({
      id: `private-media-item-${++count}`,
      ownerEmail: OWNER,
      databaseId,
      documentId: item,
    });
    await expect(canRead(id, SHARED)).resolves.toBe(true);

    await db
      .update(schema.contentDatabases)
      .set({ deletedAt: new Date().toISOString() })
      .where(eq(schema.contentDatabases.id, databaseId));
    await expect(canRead(id, SHARED)).resolves.toBe(false);
    expect((await get(id, SHARED)).status).toBe(404);
  });

  it("serves an image a page shows in a property value until the value drops it", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const page = await document();
    await share(page);
    const valueJson = JSON.stringify([`/api/private-media/${id}`]);
    const files = await outsideBody(page);
    await files.setValue(valueJson);
    await save(page, valueJson);
    expect(await references(page, id)).toHaveLength(1);

    await expect(canRead(id, SHARED)).resolves.toBe(true);
    await expect(canRead(id, OTHER)).resolves.toBe(false);
    expect((await get(id, SHARED)).status).toBe(200);
    expect((await get(id)).status).toBe(404);

    await files.setValue(JSON.stringify(["https://example.test/other.png"]));
    await expect(canRead(id, SHARED)).resolves.toBe(false);
  });

  it("serves an image a page shows in a Blocks field until the field drops it", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const page = await document();
    await share(page);
    const field = await outsideBody(page);
    await field.setField(body(id));
    await save(page, body(id));

    await expect(canRead(id, SHARED)).resolves.toBe(true);
    await expect(canRead(id, OTHER)).resolves.toBe(false);

    await field.setField("No image here.");
    await expect(canRead(id, SHARED)).resolves.toBe(false);
  });

  it("does not serve a property image to readers of a page it isn't bound to", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const page = await document({ ownerEmail: OTHER });
    await share(page);
    const valueJson = JSON.stringify([`/api/private-media/${id}`]);
    await (await outsideBody(page)).setValue(valueJson);
    // The page's owner never saw the image, so the save leaves it unbound.
    await save(page, valueJson, OTHER);
    expect(await references(page, id)).toHaveLength(0);
    await expect(canRead(id, SHARED)).resolves.toBe(false);
  });

  it("does not serve an image that only a computed value shows", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const page = await document();
    await share(page);
    const valueJson = JSON.stringify([`/api/private-media/${id}`]);
    await (await outsideBody(page, "rollup")).setValue(valueJson);
    await save(page, valueJson);
    expect(await references(page, id)).toHaveLength(1);
    // get-document holds rollups back from a reader shared only the page.
    await expect(canRead(id, SHARED)).resolves.toBe(false);
  });

  it("stops serving a property image once its page leaves the collection", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const page = await document();
    await share(page);
    const valueJson = JSON.stringify([`/api/private-media/${id}`]);
    const files = await outsideBody(page);
    await files.setValue(valueJson);
    await save(page, valueJson);
    await expect(canRead(id, SHARED)).resolves.toBe(true);

    // get-document no longer shows the page that collection's values.
    await files.leaveCollection();
    await expect(canRead(id, SHARED)).resolves.toBe(false);
  });

  it("serves an image on a public page without a session", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const page = await document({ visibility: "public", content });
    await save(page, content);
    await expect(canRead(id)).resolves.toBe(true);
    expect((await get(id)).status).toBe(200);
  });

  it("refuses an anonymous reader of a private space page with the same 404", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const page = await document({ spaceId: "private-media-space", content });
    await save(page, content);
    await expect(canRead(id)).resolves.toBe(false);
    expect((await get(id)).status).toBe(404);
  });

  it("serves an unsaved image to its uploader only", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    expect((await get(id, OWNER)).status).toBe(200);
    expect((await get(id, SHARED)).status).toBe(404);
  });

  it("redirects to storage's short-lived link, and sandboxes SVG", async () => {
    const linked = mediaId();
    await uploaded(linked, OWNER);
    redirects.add(linked);
    const redirected = await get(linked, OWNER);
    expect(redirected.status).toBe(302);
    expect(redirected.headers.get("location")).toBe(
      "https://storage.test/signed",
    );
    expect(redirected.headers.get("cache-control")).toBe("private, no-store");

    const svg = mediaId("5");
    await uploaded(svg, OWNER);
    const response = await get(svg, OWNER);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("image/svg+xml");
    expect(response.headers.get("content-security-policy")).toContain(
      "sandbox",
    );
  });

  it("reads an image's bytes out of storage, for the page's readers only", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    redirects.add(id);
    const stored = vi
      .spyOn(globalThis, "fetch")
      .mockImplementation(async () => new Response(new Uint8Array([7, 8, 9])));
    try {
      expect((await get(id, OTHER, "?bytes=1")).status).toBe(404);
      expect(stored).not.toHaveBeenCalled();

      const response = await get(id, OWNER, "?bytes=1");
      expect(response.status).toBe(200);
      expect(response.headers.get("content-type")).toBe("image/png");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect([...new Uint8Array(await response.arrayBuffer())]).toEqual([
        7, 8, 9,
      ]);
      expect(stored.mock.calls.map(([url]) => url)).toEqual([
        "https://storage.test/signed",
      ]);

      stored.mockResolvedValueOnce(new Response(null, { status: 403 }));
      expect((await get(id, OWNER, "?bytes=1")).status).toBe(502);
      stored.mockResolvedValueOnce(new Response(new Uint8Array([7, 8])));
      expect((await get(id, OWNER, "?bytes=1")).status).toBe(502);
    } finally {
      stored.mockRestore();
    }
  });

  it("binds images when update-document saves a body", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const page = await document();
    await share(page);
    await runAsPersonalUser(OWNER, () =>
      updateDocumentAction.run({ id: page, content: body(id) }),
    );
    expect(await references(page, id)).toHaveLength(1);
    await expect(canRead(id, SHARED)).resolves.toBe(true);
  });

  it("binds images when edit-document saves a body", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const page = await document({ content: "Before" });
    await share(page);
    await runAsPersonalUser(OWNER, () =>
      editDocumentAction.run({ id: page, find: "Before", replace: body(id) }),
    );
    expect(await references(page, id)).toHaveLength(1);
    await expect(canRead(id, SHARED)).resolves.toBe(true);
  });

  it("checks a save's new images on the save's own transaction", async () => {
    const own = mediaId();
    const copied = mediaId();
    await uploaded(own, SHARED);
    await uploaded(copied, OWNER);
    const source = await document({ content: body(copied) });
    await share(source);
    await save(source, body(copied));
    const content = body(own, copied);
    const page = await document({ ownerEmail: SHARED, content });

    // A live-copy save holds a raw transaction, scoped as core scopes it.
    // A check that queried another connection would wait on this one.
    const exec = getDbExec();
    assert(exec.transaction);
    const statements: string[] = [];
    await exec.transaction(async (tx) => {
      // raw-sql-ok: records and forwards the checks' own statements unchanged.
      const recorded: DbExec = {
        execute(input) {
          statements.push(typeof input === "string" ? input : input.sql);
          return tx.execute(input);
        },
      };
      await runAsPersonalUser(SHARED, () =>
        withDbExec(recorded, () =>
          refs.syncPrivateMediaReferences(drizzleOverExec(recorded), {
            documentId: page,
            after: content,
            userEmail: SHARED,
          }),
        ),
      );
    });
    expect(await references(page, own)).toHaveLength(1);
    expect(await references(page, copied)).toHaveLength(1);
    // Ownership, the pages that link the copy, and the access rules.
    const ran = (pattern: RegExp) =>
      statements.some((sql) => pattern.test(sql));
    expect(ran(/from "private_media"/)).toBe(true);
    expect(
      ran(/from "content_private_media_references" inner join "documents"/),
    ).toBe(true);
    expect(ran(/from "document_shares"/)).toBe(true);

    // update-document saves in a Drizzle transaction instead.
    const viaAction = await document({ ownerEmail: SHARED });
    await runAsPersonalUser(SHARED, () =>
      updateDocumentAction.run({ id: viaAction, content: body(copied) }),
    );
    expect(await references(viaAction, copied)).toHaveLength(1);
  });
  it("gives an agent reading a page a link that opens each of its images for an hour", async () => {
    const id = mediaId();
    const unbound = mediaId();
    await uploaded(id, OWNER);
    await uploaded(unbound, OTHER);
    const content = body(id, unbound);
    const page = await document({ content });
    await share(page);
    // The owner can't see the other uploader's image, so it stays unbound.
    await save(page, content);
    const read = (caller: "mcp" | "mcp-widget" | "frontend") =>
      runWithRequestContext(
        {
          userEmail: SHARED,
          orgScope: "personal",
          requestOrigin: "https://content.test",
        },
        () => getDocumentAction.run({ id: page }, { caller }),
      );

    const agent = await read("mcp");
    expect(agent.privateMediaLinks?.links).toEqual([
      {
        src: `/api/private-media/${id}`,
        url: expect.stringMatching(
          new RegExp(
            `^https://content[.]test/api/private-media/${id}[?]agent_access=[A-Za-z0-9_.-]+$`,
          ),
        ),
      },
    ]);
    const expiresIn =
      Date.parse(agent.privateMediaLinks?.expiresAt ?? "") - Date.now();
    expect(expiresIn).toBeGreaterThan(59 * 60_000);
    expect(expiresIn).toBeLessThanOrEqual(60 * 60_000);
    // MCP widgets fetch without credentials too; the editor uses its cookie.
    expect((await read("mcp-widget")).privateMediaLinks?.links).toHaveLength(1);
    expect((await read("frontend")).privateMediaLinks).toBeUndefined();

    const token =
      new URL(agent.privateMediaLinks?.links[0]?.url ?? "").searchParams.get(
        "agent_access",
      ) ?? "";
    const opened = await get(`${id}?agent_access=${token}`);
    expect(opened.status).toBe(200);
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    expect(opened.headers.get("cache-control")).toBe("private, no-store");
    const policy = "cross-origin-resource-policy";
    expect(opened.headers.get(policy)).toBe("cross-origin");
    expect((await get(id, OWNER)).headers.get(policy)).toBeNull();
    expect((await get(`${unbound}?agent_access=${token}`)).status).toBe(404);
    expect(
      (await get(`${id}?agent_access=${token.slice(0, -2)}AA`)).status,
    ).toBe(404);
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 61 * 60_000 });
    try {
      expect((await get(`${id}?agent_access=${token}`)).status).toBe(404);
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens an image read by its link alone only by that link, whoever's cookie comes along", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const page = await document({ content });
    await share(page);
    await save(page, content);
    const agent = await runWithRequestContext(
      { userEmail: SHARED, requestOrigin: "https://content.test" },
      () => getDocumentAction.run({ id: page }, { caller: "mcp" }),
    );
    const token =
      new URL(agent.privateMediaLinks?.links[0]?.url ?? "").searchParams.get(
        "agent_access",
      ) ?? "";

    expect((await get(id, OWNER)).status).toBe(200);
    expect((await get(id, OWNER, "?link_only=1")).status).toBe(404);
    expect((await get(id, SHARED, "?bytes=1&link_only=1")).status).toBe(404);
    const opened = await get(
      id,
      OWNER,
      `?agent_access=${token}&bytes=1&link_only=1`,
    );
    expect(opened.status).toBe(200);
    expect(new Uint8Array(await opened.arrayBuffer())).toEqual(
      new Uint8Array([1, 2, 3]),
    );
    vi.useFakeTimers({ toFake: ["Date"], now: Date.now() + 61 * 60_000 });
    try {
      const lapsed = `?agent_access=${token}&bytes=1&link_only=1`;
      expect((await get(id, OWNER, lapsed)).status).toBe(404);
      expect((await get(id, OWNER, `?agent_access=${token}`)).status).toBe(200);
    } finally {
      vi.useRealTimers();
    }
  });

  it("gives an agent links to images in a page's property values and Blocks fields", async () => {
    const inProperty = mediaId();
    const inField = mediaId();
    const inBody = mediaId();
    for (const id of [inProperty, inField, inBody]) await uploaded(id, OWNER);
    const content = body(inBody);
    const page = await document({ content });
    await share(page);
    const outside = await outsideBody(page);
    const valueJson = JSON.stringify([`/api/private-media/${inProperty}`]);
    await outside.setValue(valueJson);
    await outside.setField(body(inField));
    for (const text of [content, valueJson, body(inField)]) {
      await save(page, text);
    }

    const agent = await runWithRequestContext(
      {
        userEmail: SHARED,
        orgScope: "personal",
        requestOrigin: "https://content.test",
      },
      () => getDocumentAction.run({ id: page }, { caller: "mcp" }),
    );
    expect(agent.privateMediaLinks?.links.map((link) => link.src)).toEqual([
      `/api/private-media/${inBody}`,
      `/api/private-media/${inProperty}`,
      `/api/private-media/${inField}`,
    ]);
  });

  it("says how many images got no link when a page has more than 200", async () => {
    const ids = Array.from({ length: 201 }, () => mediaId());
    const page = await document({ content: body(...ids) });
    await db
      .insert(schema.privateMediaReferences)
      .values(ids.map((id) => ({ documentId: page, mediaId: id })));
    const read = (offset?: number) =>
      runAsPersonalUser(OWNER, () =>
        getDocumentAction.run(
          { id: page, ...(offset === undefined ? {} : { offset }) },
          { caller: "mcp" },
        ),
      );
    const linked: string[] = [];
    let result = await read();
    for (;;) {
      expect(result.privateMediaLinks?.omitted).toBe(1);
      linked.push(...(result.privateMediaLinks?.links ?? []).map((l) => l.src));
      const next = result.contentPage?.nextOffset;
      if (next === undefined) break;
      result = await read(next);
    }
    expect(linked).toHaveLength(200);
    expect(new Set(linked).size).toBe(200);
    expect(linked[199]).toBe(`/api/private-media/${ids[199]}`);
    expect(linked).not.toContain(`/api/private-media/${ids[200]}`);
  });

  it("gives image links to an agent reading a private page by its share link", async () => {
    const id = mediaId();
    await uploaded(id, OWNER);
    const content = body(id);
    const page = await document({ content });
    await save(page, content);
    const { token } = createScopedAgentAccessGrant({
      resourceKind: DOCUMENT_AGENT_RESOURCE_KIND,
      resourceId: page,
    });
    const response = await readMedia(
      `http://content.test/context?id=${page}&agent_access=${token}`,
    );
    expect(response.status).toBe(200);
    const result = (await response.json()) as {
      privateMediaLinks?: { links: Array<{ src: string; url: string }> };
    };
    const link = result.privateMediaLinks?.links[0];
    expect(link?.src).toBe(`/api/private-media/${id}`);
    expect(link?.url).toMatch(
      new RegExp(
        `^http://content[.]test/api/private-media/${id}[?]agent_access=`,
      ),
    );
    // The page's own token is not a link to its images.
    expect((await get(`${id}?agent_access=${token}`)).status).toBe(404);
    const imageToken =
      new URL(link?.url ?? "").searchParams.get("agent_access") ?? "";
    expect((await get(`${id}?agent_access=${imageToken}`)).status).toBe(200);

    // Once the collection holding the page is deleted, the browser route
    // refuses the image, so a share-link read gets no new link to it.
    const databaseId = `private-media-db-${++count}`;
    await db.insert(schema.contentDatabases).values({
      id: databaseId,
      ownerEmail: OWNER,
      documentId: await document(),
      deletedAt: new Date().toISOString(),
    });
    await db.insert(schema.contentDatabaseItems).values({
      id: `private-media-item-${++count}`,
      ownerEmail: OWNER,
      databaseId,
      documentId: page,
    });
    const deleted = await readMedia(
      `http://content.test/context?id=${page}&agent_access=${token}`,
    );
    expect(deleted.status).toBe(200);
    expect(
      ((await deleted.json()) as { privateMediaLinks?: unknown })
        .privateMediaLinks,
    ).toBeUndefined();
  });
});
