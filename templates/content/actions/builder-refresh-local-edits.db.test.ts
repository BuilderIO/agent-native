import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// guard:allow-unscoped — isolated PGlite fixtures intentionally inspect rows directly.

import { getDbExec } from "@agent-native/core/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";

import type { ContentDatabaseItem } from "../shared/api";
import {
  BUILDER_CMS_BODY_BLOCK_COUNT_KEY,
  BUILDER_CMS_BODY_CONTENT_KEY,
} from "./_builder-cms-source-adapter.js";
import { withPublishedInteractiveHtmlLinks } from "./_interactive-html-blocks.js";

const MODEL = "collection-local-edits";
const OWNER = "owner@example.com";
const DATABASE_ID = "db_local_edits";
const DATABASE_DOCUMENT_ID = "doc_db_local_edits";
const SOURCE_ID = "src_local_edits";
const AUTHOR_PROPERTY_ID = "prop_local_edits_author";
const SPACE_ID = "space_local_edits";

const builder = vi.hoisted(() => ({
  entries: new Map<
    string,
    { title: string; author: string; topic?: string; updatedAt: string }
  >(),
  entriesPerRead: Number.POSITIVE_INFINITY,
  // Builder can leave out the time an entry last changed.
  bodyReadOmitsUpdateTime: false,
  bodyReadGate: null as null | Promise<void>,
  // How Builder reports an emptied body: an empty block list, or an empty
  // blocks string with no list.
  emptiedBodies: new Map<string, "blocks" | "blocksString">(),
  // Runs once as the refresh reads the model's fields, after it read the
  // collection's field mappings.
  beforeModelFieldsRead: null as null | (() => Promise<void>),
  beforeEntriesRead: null as null | (() => Promise<void>),
}));

vi.mock("./_builder-cms-read-client.js", async () => {
  const actual = await vi.importActual<
    typeof import("./_builder-cms-read-client.js")
  >("./_builder-cms-read-client.js");
  const toEntry = (
    id: string,
    entry: { title: string; author: string; topic?: string; updatedAt: string },
  ) => ({
    id,
    model: MODEL,
    title: entry.title,
    urlPath: `/blog/${id}`,
    updatedAt: entry.updatedAt,
    sourceValues: {
      "data.title": entry.title,
      "data.url": `/blog/${id}`,
      "data.author": entry.author,
      ...(entry.topic === undefined ? {} : { "data.topic": entry.topic }),
      lastUpdated: entry.updatedAt,
      published: "draft",
    },
  });
  return {
    ...actual,
    readBuilderCmsModelFields: vi.fn(async () => {
      const beforeRead = builder.beforeModelFieldsRead;
      builder.beforeModelFieldsRead = null;
      await beforeRead?.();
      return [
        { name: "title", type: "string", required: true },
        { name: "author", type: "string", required: false },
      ];
    }),
    readBuilderCmsContentEntries: vi.fn(
      async (args?: { includeBodies?: boolean; offset?: number }) => {
        const beforeRead = builder.beforeEntriesRead;
        builder.beforeEntriesRead = null;
        await beforeRead?.();
        if (args?.includeBodies) await builder.bodyReadGate;
        const startOffset = args?.offset ?? 0;
        const nextOffset = Math.min(
          startOffset + builder.entriesPerRead,
          builder.entries.size,
        );
        const hasMore = nextOffset < builder.entries.size;
        const page = [...builder.entries].slice(startOffset, nextOffset);
        const entries = page.map(([id, entry]) => {
          if (!args?.includeBodies) return toEntry(id, entry);
          const { updatedAt, ...withoutUpdateTime } = toEntry(id, entry);
          const { lastUpdated, ...valuesWithoutUpdateTime } =
            withoutUpdateTime.sourceValues;
          const timed = !builder.bodyReadOmitsUpdateTime;
          return {
            ...withoutUpdateTime,
            ...(timed ? { updatedAt } : {}),
            sourceValues: timed
              ? withoutUpdateTime.sourceValues
              : valuesWithoutUpdateTime,
            rawEntry: {
              id,
              model: MODEL,
              name: entry.title,
              ...(timed ? { lastUpdated } : {}),
              data: {
                title: entry.title,
                url: `/blog/${id}`,
                author: entry.author,
                blocks: [
                  {
                    "@type": "@builder.io/sdk:Element",
                    "@version": 2,
                    id: `text-${id}`,
                    component: {
                      name: "Text",
                      options: { text: `<p>Body ${id}</p>` },
                    },
                  },
                ],
              },
            },
          };
        });
        return {
          state: "live",
          entries,
          fetchedAt: "2026-10-24T00:00:00.000Z",
          message: null,
          progress: {
            requestedLimit: 500,
            pageSize: 100,
            startOffset,
            nextOffset,
            fetchedEntryCount: nextOffset,
            hasMore,
            partial: hasMore,
            readMode: "builder-api",
          },
        };
      },
    ),
    readBuilderCmsContentEntry: vi.fn(async () => null),
    // A live read of an entry whose body Builder emptied.
    readBuilderCmsContentEntryResult: vi.fn(
      async (args: { entryId: string }) => {
        const entry = builder.entries.get(args.entryId);
        if (!entry || !builder.emptiedBodies.has(args.entryId)) {
          return {
            state: "not_found",
            entry: null,
            providerStatus: "http_200_not_found",
          };
        }
        const found = toEntry(args.entryId, entry);
        const emptyList = builder.emptiedBodies.get(args.entryId) === "blocks";
        return {
          state: "found",
          providerStatus: "http_200",
          entry: {
            ...found,
            sourceValues: emptyList
              ? { ...found.sourceValues, [BUILDER_CMS_BODY_BLOCK_COUNT_KEY]: 0 }
              : found.sourceValues,
            rawEntry: {
              id: args.entryId,
              model: MODEL,
              name: entry.title,
              lastUpdated: entry.updatedAt,
              data: {
                title: entry.title,
                author: entry.author,
                ...(emptyList ? { blocks: [] } : { blocksString: "" }),
              },
            },
          },
        };
      },
    ),
  };
});

type LockTx = Parameters<
  (typeof import("./_content-database-mutation-lock.js"))["lockContentDatabaseMutation"]
>[0];

const membershipLock = vi.hoisted(() => ({
  beforeNextLock: null as null | ((itemIds: string[]) => Promise<void>),
  onLockExisting: null as null | ((tx: LockTx) => Promise<void>),
}));

vi.mock("./_database-membership-lock.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./_database-membership-lock.js")>();
  return {
    ...actual,
    async lockDatabaseMemberships(
      ...args: Parameters<typeof actual.lockDatabaseMemberships>
    ) {
      const beforeLock = membershipLock.beforeNextLock;
      membershipLock.beforeNextLock = null;
      await beforeLock?.(args[1]);
      return actual.lockDatabaseMemberships(...args);
    },
    async lockExistingDatabaseMemberships(
      ...args: Parameters<typeof actual.lockExistingDatabaseMemberships>
    ) {
      await membershipLock.onLockExisting?.(args[0]);
      return actual.lockExistingDatabaseMemberships(...args);
    },
  };
});

const databaseLock = vi.hoisted(() => ({
  beforeNextLock: null as null | ((tx: LockTx) => Promise<void>),
}));

vi.mock("./_content-database-mutation-lock.js", async (importOriginal) => {
  const actual =
    await importOriginal<
      typeof import("./_content-database-mutation-lock.js")
    >();
  return {
    ...actual,
    async lockContentDatabaseMutation(
      ...args: Parameters<typeof actual.lockContentDatabaseMutation>
    ) {
      const beforeLock = databaseLock.beforeNextLock;
      databaseLock.beforeNextLock = null;
      await beforeLock?.(args[0]);
      return actual.lockContentDatabaseMutation(...args);
    },
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `builder-refresh-local-edits-${process.pid}-${Date.now()}.pglite`,
);

let getDb: (typeof import("../server/db/index.js"))["getDb"];
let schema: typeof import("../server/db/schema.js");
let utils: typeof import("./_database-source-utils.js");
let records: typeof import("./_builder-cms-unpublished-changes.js");

let clock = 0;
function tick() {
  clock += 1;
  return new Date(Date.UTC(2026, 9, 24, 1, clock)).toISOString();
}

async function refresh() {
  const db = getDb();
  const [database] = await db
    .select()
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, DATABASE_ID));
  const [source] = await db
    .select()
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.id, SOURCE_ID));
  await utils.resyncBuilderCmsSourceSnapshot({
    database,
    source,
    now: tick(),
  });
}

async function documentIdFor(entryId: string) {
  const [row] = await getDb()
    .select({ documentId: schema.contentDatabaseSourceRows.documentId })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID),
        eq(schema.contentDatabaseSourceRows.sourceRowId, entryId),
      ),
    );
  return row.documentId as string;
}

async function localAuthor(entryId: string) {
  const [value = null] = await getDb()
    .select({ valueJson: schema.documentPropertyValues.valueJson })
    .from(schema.documentPropertyValues)
    .where(
      and(
        eq(
          schema.documentPropertyValues.documentId,
          await documentIdFor(entryId),
        ),
        eq(schema.documentPropertyValues.propertyId, AUTHOR_PROPERTY_ID),
      ),
    );
  return value ? JSON.parse(value.valueJson) : undefined;
}

async function editAuthor(entryId: string, author: string) {
  await getDb()
    .update(schema.documentPropertyValues)
    .set({ valueJson: JSON.stringify(author), updatedAt: tick() })
    .where(
      and(
        eq(
          schema.documentPropertyValues.documentId,
          await documentIdFor(entryId),
        ),
        eq(schema.documentPropertyValues.propertyId, AUTHOR_PROPERTY_ID),
      ),
    );
}

function builderEntry(entryId: string) {
  const entry = builder.entries.get(entryId);
  if (!entry) throw new Error(`Builder has no entry ${entryId}`);
  return entry;
}

function editInBuilder(
  entryId: string,
  changes: { title?: string; author?: string },
) {
  builder.entries.set(entryId, {
    ...builderEntry(entryId),
    ...changes,
    updatedAt: tick(),
  });
}

async function localTitle(entryId: string) {
  const [document] = await getDb()
    .select({ title: schema.documents.title })
    .from(schema.documents)
    .where(eq(schema.documents.id, await documentIdFor(entryId)));
  return document.title as string;
}

async function editTitle(entryId: string, title: string) {
  await getDb()
    .update(schema.documents)
    .set({ title, updatedAt: tick() })
    .where(eq(schema.documents.id, await documentIdFor(entryId)));
}

async function hydrateBody(entryId: string, body: string | null) {
  const [row] = await getDb()
    .select()
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID),
        eq(schema.contentDatabaseSourceRows.sourceRowId, entryId),
      ),
    );
  const entry = builderEntry(entryId);
  const updatedAt = tick();
  await utils.enqueueBuilderBodyHydration({
    sourceId: SOURCE_ID,
    ownerEmail: OWNER,
    orgId: null,
    databaseItemId: row.databaseItemId,
    documentId: row.documentId,
    sourceTable: MODEL,
    entry: {
      id: entryId,
      model: MODEL,
      title: entry.title,
      urlPath: `/blog/${entryId}`,
      updatedAt,
      sourceValues: {
        "data.title": entry.title,
        "data.url": `/blog/${entryId}`,
        "data.author": entry.author,
        lastUpdated: updatedAt,
        published: "draft",
        // Without a body the job reads the live entry. An empty one is how
        // Builder's read of an emptied body comes back.
        ...(body === null ? {} : { [BUILDER_CMS_BODY_CONTENT_KEY]: body }),
        ...(body === "" ? { [BUILDER_CMS_BODY_BLOCK_COUNT_KEY]: 0 } : {}),
      },
    },
    now: updatedAt,
    priority: -1,
  });
  // As the background drain does: opening the page would queue the row's
  // own stored body instead.
  await utils.processBuilderBodyHydrationQueue({
    sourceId: SOURCE_ID,
    limit: 1,
  });
}

async function localBody(entryId: string) {
  const [document] = await getDb()
    .select({ content: schema.documents.content })
    .from(schema.documents)
    .where(eq(schema.documents.id, await documentIdFor(entryId)));
  return document.content as string;
}

async function editBody(entryId: string, content: string) {
  await getDb()
    .update(schema.documents)
    .set({ content, updatedAt: tick() })
    .where(eq(schema.documents.id, await documentIdFor(entryId)));
}

async function pendingEdit(entryId: string) {
  const db = getDb();
  const [database] = await db
    .select()
    .from(schema.contentDatabases)
    .where(eq(schema.contentDatabases.id, DATABASE_ID));
  const documentId = await documentIdFor(entryId);
  const snapshot = await utils.getContentDatabaseSourceSnapshotForReview(
    database,
    SOURCE_ID,
    [documentId],
  );
  return (
    snapshot?.changeSets.find(
      (changeSet) =>
        changeSet.direction === "outbound" &&
        changeSet.documentId === documentId,
    ) ?? null
  );
}

async function queuedBodyReads(entryIds: string[]) {
  const queue = schema.contentDatabaseBodyHydrationQueue;
  const rows = await getDb()
    .select({ id: queue.id })
    .from(queue)
    .where(
      and(eq(queue.sourceId, SOURCE_ID), inArray(queue.sourceRowId, entryIds)),
    );
  return rows.length;
}

async function editConflicts(entryId: string) {
  const [row] = await getDb()
    .select({
      sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
    })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID),
        eq(schema.contentDatabaseSourceRows.sourceRowId, entryId),
      ),
    );
  const read = records.readBuilderCmsEditConflicts(
    JSON.parse(row.sourceValuesJson),
  );
  return read.state === "recorded" ? read.sourceFieldKeys : read.state;
}

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as never);
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS organizations (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, created_by TEXT NOT NULL, created_at BIGINT NOT NULL,
    identity_authority TEXT, identity_id TEXT
  )`);
  await getDbExec().execute(`CREATE TABLE IF NOT EXISTS org_members (
    id TEXT PRIMARY KEY, org_id TEXT NOT NULL, email TEXT NOT NULL, role TEXT NOT NULL, joined_at BIGINT NOT NULL,
    federation_removal_pending_at INTEGER
  )`);
  utils = await import("./_database-source-utils.js");
  records = await import("./_builder-cms-unpublished-changes.js");
  const { systemIdsForContentSpace } = await import("./_content-spaces.js");
  const filesIds = systemIdsForContentSpace(SPACE_ID, "files");

  const db = getDb();
  const now = tick();
  await db.insert(schema.documents).values([
    {
      id: filesIds.documentId,
      spaceId: SPACE_ID,
      ownerEmail: OWNER,
      title: "Files",
      content: "",
      visibility: "private",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: DATABASE_DOCUMENT_ID,
      ownerEmail: OWNER,
      title: "Local edits",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(schema.contentDatabases).values([
    {
      id: filesIds.databaseId,
      spaceId: SPACE_ID,
      systemRole: "files",
      ownerEmail: OWNER,
      documentId: filesIds.documentId,
      title: "Files",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: DATABASE_ID,
      ownerEmail: OWNER,
      documentId: DATABASE_DOCUMENT_ID,
      title: "Local edits",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(schema.documentPropertyDefinitions).values({
    id: AUTHOR_PROPERTY_ID,
    ownerEmail: OWNER,
    databaseId: DATABASE_ID,
    name: "Author",
    type: "text",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSources).values({
    id: SOURCE_ID,
    ownerEmail: OWNER,
    databaseId: DATABASE_ID,
    sourceType: "builder-cms",
    sourceName: MODEL,
    sourceTable: MODEL,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: "field_local_edits_author",
    ownerEmail: OWNER,
    sourceId: SOURCE_ID,
    propertyId: AUTHOR_PROPERTY_ID,
    localFieldKey: AUTHOR_PROPERTY_ID,
    sourceFieldKey: "data.author",
    sourceFieldLabel: "Author",
    sourceFieldType: "text",
    mappingType: "property",
    writeOwner: "source",
    createdAt: now,
    updatedAt: now,
  });
  builder.entries.set("entry-a", {
    title: "Entry A",
    author: "Ada",
    updatedAt: now,
  });
  builder.entries.set("entry-b", {
    title: "Entry B",
    author: "Bea",
    updatedAt: now,
  });
  builder.entries.set("entry-c", {
    title: "Entry C",
    author: "Cy",
    updatedAt: now,
  });
  await refresh();
}, 60000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

it("keeps a value edited in Content through a refresh and takes Builder's for the rest", async () => {
  expect(await localAuthor("entry-a")).toBe("Ada");
  expect(await localAuthor("entry-b")).toBe("Bea");

  await editAuthor("entry-a", "Ada Lovelace");
  editInBuilder("entry-b", { author: "Bea Arthur" });
  await refresh();

  expect(await localAuthor("entry-a")).toBe("Ada Lovelace");
  expect(await localAuthor("entry-b")).toBe("Bea Arthur");
  expect(await pendingEdit("entry-a")).toMatchObject({
    conflictState: "none",
    fieldChanges: [
      expect.objectContaining({
        sourceFieldKey: "data.author",
        currentValue: "Ada",
        proposedValue: "Ada Lovelace",
      }),
    ],
  });
  expect(await pendingEdit("entry-b")).toBeNull();
  expect(await editConflicts("entry-a")).toBe("none");
});

it("flags an edit Builder changed too until the edit matches Builder", async () => {
  editInBuilder("entry-a", { author: "Ada King" });
  await refresh();

  expect(await localAuthor("entry-a")).toBe("Ada Lovelace");
  expect(await pendingEdit("entry-a")).toMatchObject({
    conflictState: "source_changed",
    fieldChanges: [
      expect.objectContaining({
        sourceFieldKey: "data.author",
        currentValue: "Ada King",
        proposedValue: "Ada Lovelace",
      }),
    ],
  });
  expect(await editConflicts("entry-a")).toEqual(["data.author"]);

  // Nothing changed since, but the edit still overwrites Builder's change.
  await refresh();
  expect(await pendingEdit("entry-a")).toMatchObject({
    conflictState: "source_changed",
  });

  await editAuthor("entry-a", "Ada King");
  await refresh();
  expect(await pendingEdit("entry-a")).toBeNull();
  expect(await editConflicts("entry-a")).toBe("none");
});

it("keeps an edit saved while the refresh was reading Builder", async () => {
  editInBuilder("entry-b", { author: "Bea Smith" });
  membershipLock.beforeNextLock = () => editAuthor("entry-b", "Beatrice");
  await refresh();

  expect(await localAuthor("entry-b")).toBe("Beatrice");
  expect(await pendingEdit("entry-b")).toMatchObject({
    conflictState: "source_changed",
    fieldChanges: [
      expect.objectContaining({
        currentValue: "Bea Smith",
        proposedValue: "Beatrice",
      }),
    ],
  });
});

it("takes Builder's title for an unedited page and flags an edited one Builder retitled", async () => {
  editInBuilder("entry-c", { title: "Entry C, revised" });
  await refresh();
  expect(await localTitle("entry-c")).toBe("Entry C, revised");
  expect(await pendingEdit("entry-c")).toBeNull();

  await editTitle("entry-c", "Entry C, mine");
  editInBuilder("entry-c", { title: "Entry C, theirs" });
  await refresh();
  expect(await localTitle("entry-c")).toBe("Entry C, mine");
  expect(await pendingEdit("entry-c")).toMatchObject({
    conflictState: "source_changed",
    fieldChanges: [
      expect.objectContaining({
        sourceFieldKey: "data.title",
        currentValue: "Entry C, theirs",
        proposedValue: "Entry C, mine",
      }),
    ],
  });
  expect(await editConflicts("entry-c")).toEqual([
    records.BUILDER_CMS_TITLE_CONFLICT_KEY,
  ]);

  await editTitle("entry-c", "Entry C, theirs");
  await refresh();
  expect(await pendingEdit("entry-c")).toBeNull();
  expect(await editConflicts("entry-c")).toBe("none");
});

it("takes Builder's body for an unedited page and flags an edited one Builder changed", async () => {
  await hydrateBody("entry-c", "Body C");
  expect(await localBody("entry-c")).toBe("Body C");
  await hydrateBody("entry-c", "Body C, revised");
  expect(await localBody("entry-c")).toBe("Body C, revised");
  expect(await pendingEdit("entry-c")).toBeNull();

  await hydrateBody("entry-a", "Body A");
  await editBody("entry-a", "Body A, mine");
  await hydrateBody("entry-a", "Body A, theirs");
  expect(await localBody("entry-a")).toBe("Body A, mine");
  expect(await editConflicts("entry-a")).toEqual([
    BUILDER_CMS_BODY_CONTENT_KEY,
  ]);
  expect(await pendingEdit("entry-a")).toMatchObject({
    conflictState: "source_changed",
    bodyChange: expect.anything(),
  });

  // A refresh keeps the body's flag; only a body read settles it.
  await refresh();
  expect(await editConflicts("entry-a")).toEqual([
    BUILDER_CMS_BODY_CONTENT_KEY,
  ]);

  await editBody("entry-a", "Body A, theirs");
  await hydrateBody("entry-a", "Body A, theirs");
  expect(await pendingEdit("entry-a")).toBeNull();
  expect(await editConflicts("entry-a")).toBe("none");
});

it("keeps interactive blocks, which Builder holds only the links of", async () => {
  const id = "entry-interactive";
  builder.entries.set(id, { title: id, author: "Ida", updatedAt: tick() });
  await refresh();
  await hydrateBody(id, "Body");
  const block = (count: number) =>
    `\`\`\`html interactive\n<title>Tap counter</title>\n<button>${count}</button>\n\`\`\``;
  const local = `Body\n${block(0)}\n${block(1)}`;
  await editBody(id, local);
  const linked = await withPublishedInteractiveHtmlLinks(
    await documentIdFor(id),
    local,
  );
  const [, firstLink = "", secondLink = ""] = linked.split("\n");

  const sent = (await pendingEdit(id))?.bodyChange?.proposedBlocksJson;
  for (const link of [firstLink, secondLink]) {
    expect(link).toContain("[Open “Tap counter”](");
    expect(sent).toContain(/block=([^&)]+)/.exec(link)?.[1]);
  }
  expect(sent).not.toContain("<button>");

  await hydrateBody(id, linked);
  expect(await localBody(id)).toBe(local);
  expect(await pendingEdit(id)).toBeNull();

  await hydrateBody(id, `Body, revised\n${firstLink}\n${secondLink}`);
  expect(await localBody(id)).toBe(`Body, revised\n${block(0)}\n${block(1)}`);
  expect(await pendingEdit(id)).toBeNull();

  await hydrateBody(id, `Body, revised\n${secondLink}`);
  expect(await localBody(id)).toBe(`Body, revised\n${block(1)}`);
});

it("moves an unedited property to the value a body read brings and flags an edited one", async () => {
  editInBuilder("entry-c", { author: "Cy Young" });
  await hydrateBody("entry-c", "Body C, revised");
  expect(await localAuthor("entry-c")).toBe("Cy Young");
  // The next refresh doesn't take the old value for Content's edit.
  await refresh();
  expect(await localAuthor("entry-c")).toBe("Cy Young");
  expect(await pendingEdit("entry-c")).toBeNull();

  await editAuthor("entry-a", "Ada, Countess");
  editInBuilder("entry-a", { author: "Ada Byron" });
  await hydrateBody("entry-a", "Body A, theirs");
  expect(await localAuthor("entry-a")).toBe("Ada, Countess");
  expect(await editConflicts("entry-a")).toEqual(["data.author"]);
});

it("moves an unedited title to the one a body read brings and flags an edited one", async () => {
  for (const id of ["entry-title-kept", "entry-title-mine"]) {
    builder.entries.set(id, { title: id, author: "Tess", updatedAt: tick() });
  }
  await refresh();

  editInBuilder("entry-title-kept", { title: "Retitled in Builder" });
  await hydrateBody("entry-title-kept", "Body");
  expect(await localTitle("entry-title-kept")).toBe("Retitled in Builder");
  // The next refresh doesn't take the old title for Content's edit.
  await refresh();
  expect(await localTitle("entry-title-kept")).toBe("Retitled in Builder");
  expect(await pendingEdit("entry-title-kept")).toBeNull();

  await editTitle("entry-title-mine", "Mine");
  editInBuilder("entry-title-mine", { title: "Theirs" });
  await hydrateBody("entry-title-mine", "Body");
  expect(await localTitle("entry-title-mine")).toBe("Mine");
  expect(await editConflicts("entry-title-mine")).toEqual([
    records.BUILDER_CMS_TITLE_CONFLICT_KEY,
  ]);
  await refresh();
  expect(await pendingEdit("entry-title-mine")).toMatchObject({
    conflictState: "source_changed",
    fieldChanges: [
      expect.objectContaining({
        sourceFieldKey: "data.title",
        currentValue: "Theirs",
        proposedValue: "Mine",
      }),
    ],
  });
});

it.each(["blocks", "blocksString"] as const)(
  "flags a body the page keeps when Builder reports an empty %s",
  async (shape) => {
    const id = `entry-empty-${shape}`;
    builder.entries.set(id, { title: id, author: "Dee", updatedAt: tick() });
    await refresh();
    // Content never read a body for this entry, so it can't tell an empty
    // Builder body from one Builder deleted.
    await editBody(id, "Body D");
    builder.emptiedBodies.set(id, shape);
    await hydrateBody(id, null);

    expect(await localBody(id)).toContain("Body D");
    expect(await editConflicts(id)).toEqual([BUILDER_CMS_BODY_CONTENT_KEY]);
    expect(await pendingEdit(id)).toMatchObject({
      conflictState: "source_changed",
      bodyChange: expect.anything(),
    });
  },
);

it("empties a body Content didn't edit when Builder empties it, and keeps an edited one", async () => {
  for (const id of ["entry-emptied-unedited", "entry-emptied-edited"]) {
    builder.entries.set(id, { title: id, author: "Ed", updatedAt: tick() });
  }
  await refresh();
  await hydrateBody("entry-emptied-unedited", "Body E");
  await hydrateBody("entry-emptied-edited", "Body F");
  await editBody("entry-emptied-edited", "Body F, mine");
  for (const id of ["entry-emptied-unedited", "entry-emptied-edited"]) {
    await hydrateBody(id, "");
  }

  expect(await localBody("entry-emptied-unedited")).toBe("");
  expect(await editConflicts("entry-emptied-unedited")).toBe("none");
  expect(await pendingEdit("entry-emptied-unedited")).toBeNull();
  expect(await localBody("entry-emptied-edited")).toBe("Body F, mine");
  expect(await editConflicts("entry-emptied-edited")).toEqual([
    BUILDER_CMS_BODY_CONTENT_KEY,
  ]);
});

it("flags a body edit saved while the body read waited for its locks", async () => {
  const id = "entry-body-saved-meanwhile";
  builder.entries.set(id, { title: id, author: "Mo", updatedAt: tick() });
  await refresh();
  await hydrateBody(id, "Body P");
  const documentId = await documentIdFor(id);
  let saved = false;
  membershipLock.onLockExisting = async (tx) => {
    const queued = await tx
      .select({ id: schema.contentDatabaseBodyHydrationQueue.id })
      .from(schema.contentDatabaseBodyHydrationQueue)
      .where(
        eq(schema.contentDatabaseBodyHydrationQueue.documentId, documentId),
      );
    // Only the read's own transaction finds the job queued.
    if (saved || queued.length === 0) return;
    saved = true;
    await tx
      .update(schema.documents)
      .set({ content: "Body mine", updatedAt: tick() })
      .where(eq(schema.documents.id, documentId));
  };
  try {
    await hydrateBody(id, "Body N");
  } finally {
    membershipLock.onLockExisting = null;
  }

  expect(saved).toBe(true);
  expect(await localBody(id)).toBe("Body mine");
  expect(await editConflicts(id)).toEqual([BUILDER_CMS_BODY_CONTENT_KEY]);
});

it("doesn't put back a field's values when it is unbound before the refresh writes its rows", async () => {
  const db = getDb();
  const now = tick();
  const topicPropertyId = "prop_local_edits_topic";
  const topicFieldId = "field_local_edits_topic";
  await db.insert(schema.documentPropertyDefinitions).values({
    id: topicPropertyId,
    ownerEmail: OWNER,
    databaseId: DATABASE_ID,
    name: "Topic",
    type: "text",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: topicFieldId,
    ownerEmail: OWNER,
    sourceId: SOURCE_ID,
    propertyId: topicPropertyId,
    localFieldKey: topicPropertyId,
    sourceFieldKey: "data.topic",
    sourceFieldLabel: "Topic",
    sourceFieldType: "text",
    mappingType: "property",
    writeOwner: "source",
    createdAt: now,
    updatedAt: now,
  });
  const topicValues = async () =>
    db
      .select({ valueJson: schema.documentPropertyValues.valueJson })
      .from(schema.documentPropertyValues)
      .where(eq(schema.documentPropertyValues.propertyId, topicPropertyId));
  const id = "entry-unbound-meanwhile";
  try {
    builder.entries.set(id, {
      title: id,
      author: "Una",
      topic: "Sync",
      updatedAt: tick(),
    });
    await refresh();
    expect(await topicValues()).not.toEqual([]);

    editInBuilder(id, { author: "Una B" });
    const [beforeRefresh] = await db
      .select({ lastSyncedAt: schema.contentDatabaseSourceFields.lastSyncedAt })
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, topicFieldId));
    // What unbinding the field writes, committed after the refresh synced
    // its fields and before it writes the rows. Body reads the refresh runs
    // first take the same lock.
    let unbound = false;
    const unbindOnceSynced = async (tx: LockTx) => {
      const [field = null] = await tx
        .select({
          lastSyncedAt: schema.contentDatabaseSourceFields.lastSyncedAt,
        })
        .from(schema.contentDatabaseSourceFields)
        .where(eq(schema.contentDatabaseSourceFields.id, topicFieldId));
      if (!field) throw new Error("the topic field is gone");
      if (field.lastSyncedAt === beforeRefresh.lastSyncedAt) {
        databaseLock.beforeNextLock = unbindOnceSynced;
        return;
      }
      unbound = true;
      await tx
        .delete(schema.documentPropertyValues)
        .where(eq(schema.documentPropertyValues.propertyId, topicPropertyId));
      await tx
        .update(schema.contentDatabaseSourceFields)
        .set({ propertyId: null, localFieldKey: "data.topic" })
        .where(eq(schema.contentDatabaseSourceFields.id, topicFieldId));
    };
    databaseLock.beforeNextLock = unbindOnceSynced;
    try {
      await refresh();
    } finally {
      databaseLock.beforeNextLock = null;
    }

    expect(unbound).toBe(true);
    expect(await topicValues()).toEqual([]);
    expect(await localAuthor(id)).toBe("Una B");
  } finally {
    builder.entries.set(id, { ...builderEntry(id), topic: undefined });
    await db
      .delete(schema.documentPropertyValues)
      .where(eq(schema.documentPropertyValues.propertyId, topicPropertyId));
    await db
      .delete(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, topicFieldId));
    await db
      .delete(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.id, topicPropertyId));
  }
});

it("keeps a field bound while the refresh was reading Builder", async () => {
  const db = getDb();
  const now = tick();
  const subjectPropertyId = "prop_local_edits_subject";
  const topicFieldId = "field_local_edits_bound_meanwhile";
  await db.insert(schema.documentPropertyDefinitions).values({
    id: subjectPropertyId,
    ownerEmail: OWNER,
    databaseId: DATABASE_ID,
    name: "Subject",
    type: "text",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: topicFieldId,
    ownerEmail: OWNER,
    sourceId: SOURCE_ID,
    propertyId: null,
    localFieldKey: "data.topic",
    sourceFieldKey: "data.topic",
    sourceFieldLabel: "Topic",
    sourceFieldType: "text",
    mappingType: "property",
    writeOwner: "source",
    createdAt: now,
    updatedAt: now,
  });
  const id = "entry-bound-meanwhile";
  try {
    builder.entries.set(id, {
      title: id,
      author: "Bea",
      topic: "Sync",
      updatedAt: tick(),
    });
    // What binding the field writes, committed after the refresh read the
    // collection's mappings and before it replaces them.
    builder.beforeModelFieldsRead = async () => {
      await db
        .update(schema.contentDatabaseSourceFields)
        .set({
          propertyId: subjectPropertyId,
          localFieldKey: subjectPropertyId,
        })
        .where(eq(schema.contentDatabaseSourceFields.id, topicFieldId));
    };
    await refresh();

    expect(
      await db
        .select({
          id: schema.contentDatabaseSourceFields.id,
          propertyId: schema.contentDatabaseSourceFields.propertyId,
          localFieldKey: schema.contentDatabaseSourceFields.localFieldKey,
        })
        .from(schema.contentDatabaseSourceFields)
        .where(
          and(
            eq(schema.contentDatabaseSourceFields.sourceId, SOURCE_ID),
            eq(schema.contentDatabaseSourceFields.sourceFieldKey, "data.topic"),
          ),
        ),
    ).toEqual([
      {
        id: topicFieldId,
        propertyId: subjectPropertyId,
        localFieldKey: subjectPropertyId,
      },
    ]);
  } finally {
    builder.beforeModelFieldsRead = null;
    const entry = builder.entries.get(id);
    if (entry) builder.entries.set(id, { ...entry, topic: undefined });
    await db
      .delete(schema.documentPropertyValues)
      .where(eq(schema.documentPropertyValues.propertyId, subjectPropertyId));
    await db
      .delete(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, topicFieldId));
    await db
      .delete(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.id, subjectPropertyId));
  }
});

it("moves unedited properties to the values a bulk body read brings and flags an edited one", async () => {
  const ids = Array.from({ length: 20 }, (_, index) => `entry-bulk-${index}`);
  for (const id of ids) {
    builder.entries.set(id, { title: id, author: "Old", updatedAt: tick() });
  }
  let openBodyRead!: () => void;
  builder.bodyReadGate = new Promise<void>((resolve) => {
    openBodyRead = resolve;
  });
  await refresh();
  await editAuthor("entry-bulk-1", "Mine");
  for (const id of ids) editInBuilder(id, { author: "New" });
  // Without an update time the read can't show it is the version the
  // refresh saw, so nothing but the values says what changed.
  builder.bodyReadOmitsUpdateTime = true;
  openBodyRead();
  try {
    await utils.processBuilderBodyHydrationQueue({
      sourceId: SOURCE_ID,
      limit: 50,
      preloadBodies: true,
    });
    await vi.waitFor(async () => expect(await queuedBodyReads(ids)).toBe(0), {
      timeout: 10_000,
    });
  } finally {
    builder.bodyReadGate = null;
    builder.bodyReadOmitsUpdateTime = false;
  }

  expect(await localBody("entry-bulk-0")).toContain("Body entry-bulk-0");
  expect(await localAuthor("entry-bulk-0")).toBe("New");
  expect(await localAuthor("entry-bulk-1")).toBe("Mine");
  expect(await editConflicts("entry-bulk-1")).toEqual(["data.author"]);
});

it("keeps the title's conflict apart from a property mapped to Builder's title", async () => {
  const db = getDb();
  const now = tick();
  const titlePropertyId = "prop_local_edits_title";
  const titleFieldId = "field_local_edits_title";
  // A property named "Title" maps to Builder's `data.title`, as the page
  // title does.
  await db.insert(schema.documentPropertyDefinitions).values({
    id: titlePropertyId,
    ownerEmail: OWNER,
    databaseId: DATABASE_ID,
    name: "Title",
    type: "text",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: titleFieldId,
    ownerEmail: OWNER,
    sourceId: SOURCE_ID,
    propertyId: titlePropertyId,
    localFieldKey: titlePropertyId,
    sourceFieldKey: "data.title",
    sourceFieldLabel: "Title",
    sourceFieldType: "text",
    mappingType: "property",
    writeOwner: "source",
    createdAt: now,
    updatedAt: now,
  });
  try {
    for (const id of ["entry-shared-page", "entry-shared-property"]) {
      builder.entries.set(id, { title: id, author: "Sam", updatedAt: tick() });
    }
    await refresh();

    await editTitle("entry-shared-page", "Page title, mine");
    editInBuilder("entry-shared-page", { title: "Page title, theirs" });
    await refresh();
    expect(await localTitle("entry-shared-page")).toBe("Page title, mine");
    expect(await editConflicts("entry-shared-page")).toEqual([
      records.BUILDER_CMS_TITLE_CONFLICT_KEY,
    ]);
    expect(await pendingEdit("entry-shared-page")).toMatchObject({
      conflictState: "source_changed",
    });

    await getDb()
      .update(schema.documentPropertyValues)
      .set({
        valueJson: JSON.stringify("Property title, mine"),
        updatedAt: tick(),
      })
      .where(
        and(
          eq(
            schema.documentPropertyValues.documentId,
            await documentIdFor("entry-shared-property"),
          ),
          eq(schema.documentPropertyValues.propertyId, titlePropertyId),
        ),
      );
    editInBuilder("entry-shared-property", { title: "Property title, theirs" });
    await refresh();
    expect(await localTitle("entry-shared-property")).toBe(
      "Property title, theirs",
    );
    expect(await editConflicts("entry-shared-property")).toEqual([
      "data.title",
    ]);
  } finally {
    await db
      .delete(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, titleFieldId));
    await db
      .delete(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.id, titlePropertyId));
  }
});

it("locks the collection, then the membership before the hydration queue row, as binding a field and enqueue do", async () => {
  const id = "entry-lock-order";
  builder.entries.set(id, { title: id, author: "Lou", updatedAt: tick() });
  await refresh();
  const documentId = await documentIdFor(id);
  // Whether the hydration's transaction already wrote the queue row when it
  // took the membership lock, and whether it held the collection's lock.
  const queueRowWrittenFirst: boolean[] = [];
  const collectionLockedFirst: boolean[] = [];
  membershipLock.onLockExisting = async (tx) => {
    const result = await tx.execute(
      sql`select xmin::text = (txid_current() % 4294967296)::text as written
        from content_database_body_hydration_queue
        where document_id = ${documentId}`,
    );
    const rows = result.rows ?? result;
    for (const row of rows) {
      queueRowWrittenFirst.push(row.written);
    }
    // Enqueueing finds no job yet; only the read's own transaction does.
    if (rows.length === 0) return;
    const collection = await tx.execute(
      sql`select xmin::text = (txid_current() % 4294967296)::text as locked
        from content_databases
        where id = ${DATABASE_ID}`,
    );
    for (const row of collection.rows ?? collection) {
      collectionLockedFirst.push(row.locked);
    }
  };
  try {
    await hydrateBody(id, "Body L");
    builder.emptiedBodies.set(id, "blocks");
    await hydrateBody(id, null);
  } finally {
    membershipLock.onLockExisting = null;
  }

  expect(queueRowWrittenFirst.length).toBeGreaterThanOrEqual(2);
  expect(queueRowWrittenFirst).not.toContain(true);
  expect(collectionLockedFirst.length).toBeGreaterThanOrEqual(2);
  expect(collectionLockedFirst).not.toContain(false);
});

it("writes no rows or status column for a source disconnected while the refresh read Builder", async () => {
  const db = getDb();
  const [source] = await db
    .select()
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.id, SOURCE_ID));
  const rows = await db
    .select()
    .from(schema.contentDatabaseSourceRows)
    .where(eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID));
  const statusProperty = () =>
    db
      .select({ id: schema.documentPropertyDefinitions.id })
      .from(schema.documentPropertyDefinitions)
      .where(
        and(
          eq(schema.documentPropertyDefinitions.databaseId, DATABASE_ID),
          eq(schema.documentPropertyDefinitions.systemRole, "builder_status"),
        ),
      );
  const [{ id: statusPropertyId }] = await statusProperty();
  const documentId = await documentIdFor("entry-a");
  const [item] = await db
    .select({
      id: schema.contentDatabaseItems.id,
      position: schema.contentDatabaseItems.position,
    })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.documentId, documentId));
  const now = tick();
  // What disconnecting deletes, committed after the refresh read Builder and
  // before it writes the rows. The status column is left, as one the refresh
  // made after the disconnect's cleanup would be.
  databaseLock.beforeNextLock = async (tx) => {
    await tx
      .delete(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID));
    await tx
      .delete(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, SOURCE_ID));
  };
  try {
    await expect(
      utils.replaceMockSourceRows({
        sourceId: SOURCE_ID,
        ownerEmail: OWNER,
        sourceType: "builder-cms",
        sourceTable: MODEL,
        items: [
          {
            id: item.id,
            databaseId: DATABASE_ID,
            document: { id: documentId, title: "Entry A", content: "" },
            position: item.position,
            properties: [],
          } as unknown as ContentDatabaseItem,
        ],
        now,
        builderEntriesByDocumentId: new Map([
          [
            documentId,
            {
              id: "entry-a",
              model: MODEL,
              title: "Entry A",
              urlPath: "/entry-a",
              updatedAt: now,
              sourceValues: { "data.title": "Entry A", "data.author": "Ada D" },
            },
          ],
        ]),
        documentIds: [documentId],
        materializeFields: true,
      }),
    ).rejects.toMatchObject({
      statusCode: 409,
      errorCode: "source_disconnected",
    });
    expect(
      await db
        .select({ id: schema.contentDatabaseSourceRows.id })
        .from(schema.contentDatabaseSourceRows)
        .where(eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID)),
    ).toEqual([]);
    expect(await statusProperty()).toEqual([]);
    expect(
      await db
        .select({
          documentId: schema.documentPropertyValueTombstones.documentId,
        })
        .from(schema.documentPropertyValueTombstones)
        .where(
          eq(
            schema.documentPropertyValueTombstones.propertyId,
            statusPropertyId,
          ),
        ),
    ).toEqual([]);
  } finally {
    databaseLock.beforeNextLock = null;
    await db
      .insert(schema.contentDatabaseSources)
      .values(source)
      .onConflictDoNothing();
    if (rows.length > 0) {
      await db
        .insert(schema.contentDatabaseSourceRows)
        .values(rows)
        .onConflictDoNothing();
    }
  }
});

it("tells every reader of the collection when a refresh rewrites its rows", async () => {
  const { runWithRequestContext } = await import("@agent-native/core/server");
  const refreshSource = (await import("./refresh-content-database-source.js"))
    .default;
  const refreshed = await runWithRequestContext({ userEmail: OWNER }, () =>
    refreshSource.run({ databaseId: DATABASE_ID, sourceId: SOURCE_ID }),
  );
  expect(
    refreshSource.changeResource?.({ databaseId: DATABASE_ID }, refreshed),
  ).toEqual({ resourceType: "document", resourceId: DATABASE_DOCUMENT_ID });
});

async function addPage(documentId: string, title: string, content = "") {
  const now = tick();
  await getDb().insert(schema.documents).values({
    id: documentId,
    ownerEmail: OWNER,
    title,
    content,
    createdAt: now,
    updatedAt: now,
  });
  await getDb()
    .insert(schema.contentDatabaseItems)
    .values({
      id: `item_${documentId}`,
      ownerEmail: OWNER,
      databaseId: DATABASE_ID,
      documentId,
      position: 99,
      createdAt: now,
      updatedAt: now,
    });
}

async function saveNewArticle(documentId: string, entryId: string) {
  const savedAt = tick();
  await getDb()
    .insert(schema.contentDatabaseSourceRows)
    .values({
      id: `row_${documentId}`,
      ownerEmail: OWNER,
      sourceId: SOURCE_ID,
      databaseItemId: `item_${documentId}`,
      documentId,
      sourceRowId: entryId,
      sourceQualifiedId: `builder-cms://${MODEL}/${entryId}`,
      sourceDisplayKey: "Saved article",
      provenance: "Builder CMS write adapter",
      lastSyncedAt: savedAt,
      createdAt: savedAt,
      updatedAt: savedAt,
    });
}

async function startSave(documentId: string, title: string) {
  const startedAt = tick();
  const changeSetId = `change_${documentId}`;
  await getDb()
    .insert(schema.contentDatabaseSourceChangeSets)
    .values({
      id: changeSetId,
      ownerEmail: OWNER,
      sourceId: SOURCE_ID,
      databaseItemId: `item_${documentId}`,
      documentId,
      direction: "outbound",
      state: "approved",
      summary: "Create a draft",
      fieldChangesJson: JSON.stringify([
        {
          propertyId: null,
          propertyName: "Title",
          localFieldKey: "title",
          sourceFieldKey: "data.title",
          currentValue: null,
          proposedValue: title,
        },
      ]),
      createdAt: startedAt,
      updatedAt: startedAt,
    });
  await getDb()
    .insert(schema.contentDatabaseSourceExecutions)
    .values({
      id: `execution_${documentId}`,
      ownerEmail: OWNER,
      sourceId: SOURCE_ID,
      changeSetId,
      adapter: "builder-cms",
      pushMode: "draft",
      state: "running",
      idempotencyKey: `key_${documentId}`,
      summary: "Create a draft",
      createdAt: startedAt,
      updatedAt: startedAt,
    });
}

async function finishSave(documentId: string, entryId: string) {
  await saveNewArticle(documentId, entryId);
  await getDb()
    .update(schema.contentDatabaseSourceExecutions)
    .set({ state: "succeeded", updatedAt: tick() })
    .where(
      eq(schema.contentDatabaseSourceExecutions.id, `execution_${documentId}`),
    );
}

function beforeLockingItem(itemId: string, run: () => Promise<void>) {
  const beforeLock = async (itemIds: string[]) => {
    if (itemIds.includes(itemId)) return run();
    membershipLock.beforeNextLock = beforeLock;
  };
  membershipLock.beforeNextLock = beforeLock;
}

async function itemIdFor(entryId: string) {
  const [row] = await getDb()
    .select({ itemId: schema.contentDatabaseSourceRows.databaseItemId })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID),
        eq(schema.contentDatabaseSourceRows.sourceRowId, entryId),
      ),
    );
  return row.itemId as string;
}

async function documentIdsFor(entryId: string) {
  const rows = await getDb()
    .select({ documentId: schema.contentDatabaseSourceRows.documentId })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID),
        eq(schema.contentDatabaseSourceRows.sourceRowId, entryId),
      ),
    );
  return rows.map((row) => row.documentId);
}

async function readMetadata() {
  const [source] = await getDb()
    .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
    .from(schema.contentDatabaseSources)
    .where(eq(schema.contentDatabaseSources.id, SOURCE_ID));
  return JSON.parse(source.metadataJson);
}

async function forgetReadStart() {
  const { activeReadStartedAt, ...metadata } = await readMetadata();
  expect(activeReadStartedAt).toBeTypeOf("string");
  await getDb()
    .update(schema.contentDatabaseSources)
    .set({ metadataJson: JSON.stringify(metadata) })
    .where(eq(schema.contentDatabaseSources.id, SOURCE_ID));
  return activeReadStartedAt as string;
}

async function afterRefreshListsPages() {
  await utils.sourceSetupPayload(DATABASE_ID);
}

async function pageState(documentId: string) {
  const entries = await getDb()
    .select({ entryId: schema.contentDatabaseSourceRows.sourceRowId })
    .from(schema.contentDatabaseSourceRows)
    .where(
      and(
        eq(schema.contentDatabaseSourceRows.sourceId, SOURCE_ID),
        eq(schema.contentDatabaseSourceRows.documentId, documentId),
      ),
    );
  const [item] = await getDb()
    .select({ body: schema.contentDatabaseItems.bodyHydrationStatus })
    .from(schema.contentDatabaseItems)
    .where(eq(schema.contentDatabaseItems.documentId, documentId));
  return { entries: entries.map((row) => row.entryId), body: item.body };
}

it("leaves a page Builder doesn't have without a Builder row", async () => {
  await addPage("doc_page_only_in_content", "Only in Content");
  const before = await pageState("doc_page_only_in_content");
  expect(before.entries).toEqual([]);

  await refresh();
  expect(await pageState("doc_page_only_in_content")).toEqual(before);
});

it("doesn't link a page to an entry another page holds", async () => {
  const holder = await documentIdFor("entry-b");
  await addPage("doc_page_same_title", builderEntry("entry-b").title);

  await refresh();
  expect(await pageState("doc_page_same_title")).toMatchObject({ entries: [] });
  expect(await documentIdFor("entry-b")).toBe(holder);
});

it("gives an entry its own page when two new pages share its title", async () => {
  const pages = ["doc_page_shared_title_1", "doc_page_shared_title_2"];
  builder.entries.set("entry-shared-title", {
    title: "Shared title",
    author: "Ada",
    updatedAt: tick(),
  });
  for (const documentId of pages) await addPage(documentId, "Shared title");
  try {
    await refresh();
    for (const documentId of pages) {
      expect((await pageState(documentId)).entries).toEqual([]);
    }
    const holders = await documentIdsFor("entry-shared-title");
    expect(holders).toHaveLength(1);
    expect(pages).not.toContain(holders[0]);
  } finally {
    builder.entries.delete("entry-shared-title");
  }
});

it.each([
  { neighbors: "no other page", hasNeighbor: false },
  { neighbors: "another page that has its title", hasNeighbor: true },
])(
  "leaves an entry to the page still saving it, with $neighbors",
  async ({ hasNeighbor }) => {
    const suffix = hasNeighbor ? "neighbor" : "alone";
    const documentId = `doc_page_still_saving_${suffix}`;
    const entryId = `entry-still-saving-${suffix}`;
    const title = `First title ${suffix}`;
    if (hasNeighbor) await addPage("doc_page_saving_neighbor", title);
    builder.beforeEntriesRead = async () => {
      await afterRefreshListsPages();
      await addPage(documentId, title);
      await startSave(documentId, title);
      builder.entries.set(entryId, {
        title,
        author: "Ada",
        updatedAt: tick(),
      });
      await getDb()
        .update(schema.documents)
        .set({ title: `${title}, still typing`, updatedAt: tick() })
        .where(eq(schema.documents.id, documentId));
    };
    try {
      await refresh();
      expect(await documentIdsFor(entryId)).toEqual([]);

      await finishSave(documentId, entryId);
      await refresh();
      expect(await documentIdsFor(entryId)).toEqual([documentId]);
    } finally {
      builder.entries.delete(entryId);
    }
  },
);

it("keeps the entry a page saves while a refresh matches it to another", async () => {
  const documentId = "doc_page_saved_while_matched";
  builder.entries.set("entry-matched", {
    title: "Matched title",
    author: "Ada",
    updatedAt: tick(),
  });
  await addPage(documentId, "Matched title");
  const before = await pageState(documentId);
  beforeLockingItem(`item_${documentId}`, () =>
    saveNewArticle(documentId, "entry-saved-while-matched"),
  );
  try {
    await refresh();
    expect(await pageState(documentId)).toEqual({
      ...before,
      entries: ["entry-saved-while-matched"],
    });
    const bodyReads = await getDb()
      .select({ entryId: schema.contentDatabaseBodyHydrationQueue.sourceRowId })
      .from(schema.contentDatabaseBodyHydrationQueue)
      .where(
        eq(schema.contentDatabaseBodyHydrationQueue.documentId, documentId),
      );
    expect(bodyReads).not.toContainEqual({ entryId: "entry-matched" });

    await refresh();
    const holders = await documentIdsFor("entry-matched");
    expect(holders).toHaveLength(1);
    expect(holders).not.toContain(documentId);
  } finally {
    builder.entries.delete("entry-matched");
    membershipLock.beforeNextLock = null;
  }
});

it("keeps the row of an article saved while a refresh reads page by page, until a later refresh misses it too", async () => {
  builder.entriesPerRead = Math.ceil(builder.entries.size / 2);
  try {
    await refresh();
    const documentId = "doc_page_saved_midway";
    await addPage(documentId, "Saved midway");
    await saveNewArticle(documentId, "entry-saved-midway");

    await refresh();
    expect((await pageState(documentId)).entries).toEqual([
      "entry-saved-midway",
    ]);

    await refresh();
    await refresh();
    expect((await pageState(documentId)).entries).toEqual([]);
  } finally {
    builder.entriesPerRead = Number.POSITIVE_INFINITY;
  }
});

it("keeps a row a save updates while a page-by-page refresh waits to drop it", async () => {
  builder.entriesPerRead = Math.ceil(builder.entries.size / 2);
  const documentId = "doc_page_saved_at_cleanup";
  await addPage(documentId, "Saved at cleanup", "Written in Content");
  await saveNewArticle(documentId, "entry-before-cleanup");
  let savedAgain = false;
  beforeLockingItem(`item_${documentId}`, async () => {
    savedAgain = true;
    await getDb()
      .update(schema.contentDatabaseSourceRows)
      .set({ sourceRowId: "entry-at-cleanup", lastSyncedAt: tick() })
      .where(eq(schema.contentDatabaseSourceRows.documentId, documentId));
  });
  try {
    await refresh();
    expect(savedAgain).toBe(false);
    await refresh();
    expect(savedAgain).toBe(true);
    expect((await pageState(documentId)).entries).toEqual(["entry-at-cleanup"]);
  } finally {
    builder.entriesPerRead = Number.POSITIVE_INFINITY;
    membershipLock.beforeNextLock = null;
  }
});

it("drops no rows at the end of a read that recorded no start", async () => {
  builder.entriesPerRead = Math.ceil(builder.entries.size / 2);
  const documentId = "doc_page_unknown_start";
  await addPage(documentId, "Unknown start");
  await saveNewArticle(documentId, "entry-unknown-start");
  try {
    await refresh();
    await forgetReadStart();

    await refresh();
    expect((await pageState(documentId)).entries).toEqual([
      "entry-unknown-start",
    ]);
  } finally {
    builder.entriesPerRead = Number.POSITIVE_INFINITY;
  }
});

it("keeps a read's start when its record is reset while a later page loads", async () => {
  builder.entriesPerRead = 1;
  try {
    await refresh();
    let startedAt = "";
    builder.beforeEntriesRead = async () => {
      startedAt = await forgetReadStart();
    };
    await refresh();
    expect((await readMetadata()).activeReadStartedAt).toBe(startedAt);
  } finally {
    builder.entriesPerRead = Number.POSITIVE_INFINITY;
    await refresh();
  }
  expect((await readMetadata()).activeReadStartedAt).toBeUndefined();
});

it("keeps the row and save of a page made while a refresh reads the model", async () => {
  const documentId = "doc_page_made_during_read";
  builder.beforeEntriesRead = async () => {
    await afterRefreshListsPages();
    await addPage(documentId, "Made during the read");
    await startSave(documentId, "Made during the read");
  };
  beforeLockingItem(await itemIdFor("entry-a"), () =>
    saveNewArticle(documentId, "entry-made-during-read"),
  );
  try {
    await refresh();
    expect((await pageState(documentId)).entries).toEqual([
      "entry-made-during-read",
    ]);
    const saves = await getDb()
      .select({ id: schema.contentDatabaseSourceChangeSets.id })
      .from(schema.contentDatabaseSourceChangeSets)
      .where(eq(schema.contentDatabaseSourceChangeSets.documentId, documentId));
    expect(saves).toHaveLength(1);
  } finally {
    membershipLock.beforeNextLock = null;
  }
});
