import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { getDbExec, type DrizzleDb } from "@agent-native/core/db";
import { runWithRequestContext } from "@agent-native/core/server";
import { and, eq, inArray } from "drizzle-orm";
import {
  afterAll,
  afterEach,
  assert,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";

type SourceRowTransaction = Parameters<
  Parameters<ReturnType<DrizzleDb>["transaction"]>[0]
>[0];

const sourceRowLock = vi.hoisted(() => ({
  beforeNextLock: null as null | ((tx: SourceRowTransaction) => Promise<void>),
}));

vi.mock("./_database-membership-lock.js", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./_database-membership-lock.js")>();
  return {
    ...actual,
    async lockDatabaseMemberships(
      ...args: Parameters<typeof actual.lockDatabaseMemberships>
    ) {
      const beforeLock = sourceRowLock.beforeNextLock;
      sourceRowLock.beforeNextLock = null;
      await beforeLock?.(args[0]);
      return actual.lockDatabaseMemberships(...args);
    },
  };
});

const TEST_DB_PATH = join(
  tmpdir(),
  `bind-source-field-test-${process.pid}-${Date.now()}.pglite`,
);

let getDb: () => any;
let schema: typeof import("../server/db/schema.js");
let bindAction: typeof import("./bind-content-database-source-field.js").default;
let addSourceFieldPropertyAction: typeof import("./add-content-database-source-field-property.js").default;
let configureProperty: typeof import("./configure-document-property.js").default;
let removeRowsOwnedOnlyBySource: typeof import("./change-content-database-source-role.js").removeRowsOwnedOnlyBySource;

const OWNER = "owner@example.com";

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../server/db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  const plugin = (await import("../server/plugins/db.js")).default;
  await plugin(undefined as any);
  bindAction = (await import("./bind-content-database-source-field.js"))
    .default;
  configureProperty = (await import("./configure-document-property.js"))
    .default;
  const addSourceFieldPropertyModule =
    await import("./add-content-database-source-field-property.js");
  addSourceFieldPropertyAction = addSourceFieldPropertyModule.default;
  removeRowsOwnedOnlyBySource = (
    await import("./change-content-database-source-role.js")
  ).removeRowsOwnedOnlyBySource;
}, 60000);

afterEach(() => {
  sourceRowLock.beforeNextLock = null;
  vi.restoreAllMocks();
});

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

let counter = 0;
async function asOwner<T>(fn: () => Promise<T>): Promise<T> {
  return runWithRequestContext({ userEmail: OWNER, orgScope: "personal" }, fn);
}

async function seedRowUnion() {
  const db = getDb();
  const now = new Date().toISOString();
  const suffix = `${++counter}_${Math.random().toString(36).slice(2, 7)}`;
  const databaseId = `db_${suffix}`;
  const databaseDocId = `doc_${databaseId}`;

  await db.insert(schema.documents).values({
    id: databaseDocId,
    ownerEmail: OWNER,
    title: "Row union DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail: OWNER,
    documentId: databaseDocId,
    title: "Row union DB",
    createdAt: now,
    updatedAt: now,
  });

  async function addSource(name: string, createdAt: string) {
    const id = `src_${name}_${suffix}`;
    await db.insert(schema.contentDatabaseSources).values({
      id,
      ownerEmail: OWNER,
      databaseId,
      sourceType: "builder-cms",
      sourceName: name,
      sourceTable: name,
      createdAt,
      updatedAt: createdAt,
    });
    return id;
  }
  const sourceA = await addSource("collection-a", "2026-01-01T00:00:00.000Z");
  const sourceB = await addSource("collection-b", "2026-01-02T00:00:00.000Z");

  async function addRow(
    sourceId: string,
    label: string,
    sourceValues: Record<string, unknown>,
  ) {
    const docId = `doc_${label}_${suffix}`;
    const itemId = `item_${label}_${suffix}`;
    await db.insert(schema.documents).values({
      id: docId,
      ownerEmail: OWNER,
      title: label,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseItems).values({
      id: itemId,
      ownerEmail: OWNER,
      databaseId,
      documentId: docId,
      position: counter,
      createdAt: now,
      updatedAt: now,
    });
    await db.insert(schema.contentDatabaseSourceRows).values({
      id: `row_${label}_${suffix}`,
      ownerEmail: OWNER,
      sourceId,
      databaseItemId: itemId,
      documentId: docId,
      sourceRowId: `srid_${label}`,
      sourceQualifiedId: `qid_${label}`,
      sourceDisplayKey: label,
      sourceValuesJson: JSON.stringify(sourceValues),
      createdAt: now,
      updatedAt: now,
    });
    return docId;
  }
  const a1 = await addRow(sourceA, "a1", { "data.cat": "Alpha" });
  const a2 = await addRow(sourceA, "a2", {});
  const b1 = await addRow(sourceB, "b1", { "data.cat": "Beta" });

  async function addField(
    sourceId: string,
    sourceFieldKey: string,
    sourceFieldType: string,
  ) {
    const id = `field_${sourceFieldKey}_${sourceId}`;
    await db.insert(schema.contentDatabaseSourceFields).values({
      id,
      ownerEmail: OWNER,
      sourceId,
      propertyId: null,
      localFieldKey: sourceFieldKey,
      sourceFieldKey,
      sourceFieldLabel: sourceFieldKey,
      sourceFieldType,
      mappingType: "property",
      writeOwner: "source",
      createdAt: now,
      updatedAt: now,
    });
    return id;
  }
  const fieldACat = await addField(sourceA, "data.cat", "text");
  const fieldAOther = await addField(sourceA, "data.other", "text");
  const fieldALabels = await addField(sourceA, "data.labels", "list");
  const fieldBCat = await addField(sourceB, "data.cat", "text");

  const tagPropertyId = `prop_tag_${suffix}`;
  await db.insert(schema.documentPropertyDefinitions).values({
    id: tagPropertyId,
    ownerEmail: OWNER,
    databaseId,
    name: "Tag",
    type: "text",
    visibility: "always_show",
    optionsJson: "{}",
    position: 0,
    createdAt: now,
    updatedAt: now,
  });

  return {
    databaseId,
    docs: { a1, a2, b1 },
    sourceA,
    sourceB,
    fields: { fieldACat, fieldAOther, fieldALabels, fieldBCat },
    tagPropertyId,
  };
}

async function tagValue(documentId: string, propertyId: string) {
  const db = getDb();
  const [row] = await db
    .select({ valueJson: schema.documentPropertyValues.valueJson })
    .from(schema.documentPropertyValues)
    .where(
      and(
        eq(schema.documentPropertyValues.documentId, documentId),
        eq(schema.documentPropertyValues.propertyId, propertyId),
      ),
    );
  return row ? (JSON.parse(row.valueJson) as unknown) : undefined;
}

async function seedStaleBuilderTopicsSnapshot(rowCount = 2) {
  const db = getDb();
  const now = new Date().toISOString();
  const suffix = `${++counter}_${Math.random().toString(36).slice(2, 7)}`;
  const databaseId = `db_stale_topics_${suffix}`;
  const databaseDocId = `doc_${databaseId}`;
  const sourceId = `src_stale_topics_${suffix}`;
  const fieldId = `field_stale_topics_${suffix}`;
  const rows = Array.from({ length: rowCount }, (_, index) => ({
    entryId: `entry_${index + 1}_${suffix}`,
    itemId: `item_${index + 1}_${suffix}`,
    documentId: `doc_${index + 1}_${suffix}`,
    title: `Article ${index + 1}`,
  }));

  await db.insert(schema.documents).values([
    {
      id: databaseDocId,
      ownerEmail: OWNER,
      title: "Stale Builder topics DB",
      createdAt: now,
      updatedAt: now,
    },
    ...rows.map((row) => ({
      id: row.documentId,
      ownerEmail: OWNER,
      title: row.title,
      createdAt: now,
      updatedAt: now,
    })),
  ]);
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail: OWNER,
    documentId: databaseDocId,
    title: "Stale Builder topics DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values(
    rows.map((row, position) => ({
      id: row.itemId,
      ownerEmail: OWNER,
      databaseId,
      documentId: row.documentId,
      position,
      createdAt: now,
      updatedAt: now,
    })),
  );
  await db.insert(schema.contentDatabaseSources).values({
    id: sourceId,
    ownerEmail: OWNER,
    databaseId,
    sourceType: "builder-cms",
    sourceName: "Builder blog",
    sourceTable: "blog-article",
    metadataJson: JSON.stringify({
      builderModelFields: [
        {
          name: "topics",
          label: "Topics",
          type: "list",
          inputType: "tags",
          options: ["Agent-Native", "Developer Experience"],
        },
      ],
    }),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: fieldId,
    ownerEmail: OWNER,
    sourceId,
    propertyId: null,
    localFieldKey: "data.topics",
    sourceFieldKey: "data.topics",
    sourceFieldLabel: "Topics",
    sourceFieldType: "list",
    mappingType: "property",
    writeOwner: "source",
    readOnly: 0,
    provenance: "Builder model field",
    freshness: "fresh",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceRows).values(
    rows.map((row) => ({
      id: `source_row_${row.entryId}`,
      ownerEmail: OWNER,
      sourceId,
      databaseItemId: row.itemId,
      documentId: row.documentId,
      sourceRowId: row.entryId,
      sourceQualifiedId: `builder-cms://blog-article/${row.entryId}`,
      sourceDisplayKey: row.title,
      sourceValuesJson: JSON.stringify({ "data.title": row.title }),
      createdAt: now,
      updatedAt: now,
    })),
  );

  return { databaseId, databaseDocId, sourceId, fieldId, rows, now };
}

async function seedTable(
  databaseId: string,
  columns: string[],
  rows: [string, string, number | string][],
) {
  const db = getDb();
  const now = new Date().toISOString();
  const stamp = { ownerEmail: OWNER, createdAt: now, updatedAt: now };
  const documentId = databaseId + "-page";
  await db
    .insert(schema.documents)
    .values({ ...stamp, id: documentId, title: databaseId });
  await db
    .insert(schema.contentDatabases)
    .values({ ...stamp, id: databaseId, documentId, title: databaseId });
  await db.insert(schema.documentPropertyDefinitions).values(
    columns.map((id, position) => ({
      ...stamp,
      id,
      name: id,
      databaseId,
      position,
      type: id === "signups" ? "number" : "text",
      visibility: "always_show",
      optionsJson: "{}",
    })),
  );
  for (const [position, [title, url, value]] of rows.entries()) {
    const id = databaseId + title;
    await db.insert(schema.documents).values({ ...stamp, id, title });
    await db.insert(schema.contentDatabaseItems).values({
      ...stamp,
      databaseId,
      documentId: id,
      id: id + "-item",
      position,
    });
    await db.insert(schema.documentPropertyValues).values(
      columns.map((propertyId, index) => ({
        ...stamp,
        id: id + propertyId,
        documentId: id,
        propertyId,
        valueJson: JSON.stringify(index ? value : url),
      })),
    );
  }
}

it("matches current local URLs after attaching details, reloading and editing a row", async () => {
  const db = getDb();
  const { default: attach } =
    await import("./attach-content-database-source.js");
  const { getContentDatabaseResponse } = await import("./_database-utils.js");
  const { default: suggest } = await import("./suggest-source-join-key.js");
  await seedTable(
    "articles",
    ["url", "notes"],
    [
      ["Alpha", "https://example.org/blog/alpha", "Draft"],
      ["Beta", "/blog/beta", "Review"],
      ["Gamma", "/blog/gamma", "Ready"],
    ],
  );
  await seedTable(
    "counts",
    ["path", "signups"],
    [
      ["Third", "/blog/gamma", 33],
      ["First", "/blog/alpha", 11],
      ["Second", "/blog/beta", 22],
    ],
  );
  await asOwner(async () => {
    const databaseId = "articles";
    const read = () =>
      getContentDatabaseResponse(databaseId, { limit: 10, offset: 0 });
    const match = () =>
      suggest.run({
        databaseId,
        candidateSourceType: "local-table",
        candidateSourceTable: "counts",
        sampleLimit: 10,
      });
    const { suggestion } = await match();
    assert.isOk(suggestion);
    expect(suggestion.primary.keyField).toBe("url");
    await attach.run({
      databaseId,
      sourceType: "local-table",
      sourceTable: "counts",
      relationshipMode: "details",
      join: suggestion,
      limit: 1,
      offset: 0,
    });
    const connected = await read();
    expect(connected.source?.sourceType).toBe("mock-local");
    expect(connected.source?.rows[0]?.sourceValues).toEqual({});
    const details = connected.sources?.find(
      (source) => source.sourceTable === "counts",
    );
    assert.isOk(details);
    const field = details.fields.find(
      (entry) => entry.sourceFieldKey === "signups",
    );
    assert.isOk(field);
    const { property } = await addSourceFieldPropertyAction.run({
      databaseId,
      sourceFieldId: field.id,
    });
    const values = async () =>
      (await read()).items.map((item) => [
        item.document.title,
        item.properties.find((p) => p.definition.id === "notes")?.value,
        item.properties.find(
          (p) =>
            p.definition.id === property.definition.id && p.editable === false,
        )?.value,
      ]);
    const expected = [
      ["Alpha", "Draft", 11],
      ["Beta", "Review", 22],
      ["Gamma", "Ready", 33],
    ];
    expect(await values()).toEqual(expected);
    expect((await match()).suggestion?.primary.keyField).toBe("url");
    const changeUrl = (url: string) =>
      db
        .update(schema.documentPropertyValues)
        .set({ valueJson: JSON.stringify(url) })
        .where(eq(schema.documentPropertyValues.id, "articlesAlphaurl"));
    await changeUrl("/missing");
    expect(await values()).toEqual([
      ["Alpha", "Draft", null],
      ...expected.slice(1),
    ]);
    await changeUrl("/blog/alpha");
    expect(await values()).toEqual(expected);
    const { default: refresh } =
      await import("./refresh-content-database-source.js");
    await refresh.run({ databaseId });
    expect(await values()).toEqual(expected);
    await db
      .update(schema.documentPropertyValues)
      .set({ valueJson: "44" })
      .where(eq(schema.documentPropertyValues.id, "countsFirstsignups"));
    await refresh.run({ databaseId, sourceId: details.id });
    expect(await values()).toEqual([
      ["Alpha", "Draft", 44],
      ...expected.slice(1),
    ]);
  });
});

it("matches Analytics on existing rows, keeps saved numbers on failure and updates after recovery", async () => {
  const databaseId = "stories";
  await seedTable(
    databaseId,
    ["link"],
    [
      ["Alpha", "https://example.org/blog/alpha", ""],
      ["Beta", "/blog/beta", ""],
      ["Gamma", "/blog/gamma", ""],
    ],
  );
  const { default: attach } =
    await import("./attach-content-database-source.js");
  const { default: refresh } =
    await import("./refresh-content-database-source.js");
  const { default: suggest } = await import("./suggest-source-join-key.js");
  const { getContentDatabaseResponse } = await import("./_database-utils.js");
  const peer = vi.spyOn(
    await import("../server/lib/analytics-peer.js"),
    "requestAnalytics",
  );
  const panel = (alpha: number) => ({
    ok: true as const,
    data: {
      dashboard: { id: "traffic", title: "Traffic", visibility: "private" },
      panel: {
        id: "posts",
        title: "Posts",
        type: "table",
        fingerprint: "abcdef123456",
      },
      columns: ["path", "signups"],
      rows: [
        ["/blog/gamma", 33],
        ["/blog/alpha", alpha],
        ["/blog/beta", 22],
      ],
      offset: 0,
      totalRows: 3,
      nextOffset: null,
      truncated: false,
      resultFingerprint: "batch-" + alpha,
      filters: {},
      filterSummary: "",
      capturedAt: new Date().toISOString(),
    },
  });
  peer.mockResolvedValue(panel(11));
  await asOwner(async () => {
    const sourceTable = "traffic/posts";
    vi.spyOn(
      await import("../server/lib/analytics-peer.js"),
      "analyticsLinkOrigins",
    ).mockReturnValue(["https://analytics.example.test"]);
    const { suggestion } = await suggest.run({
      databaseId,
      candidateSourceType: "analytics-panel",
      candidateSourceTable:
        "https://analytics.example.test/dashboards/traffic?tile=posts",
      sampleLimit: 10,
    });
    if (!suggestion) throw new Error("Expected a match for this panel");
    expect(suggestion.primary.keyField).toBe("link");
    await attach.run({
      databaseId,
      sourceType: "analytics-panel",
      sourceTable,
      relationshipMode: "details",
      join: suggestion,
      limit: 1,
      offset: 0,
    });
    const read = () =>
      getContentDatabaseResponse(databaseId, { limit: 10, offset: 0 });
    const source = (await read()).sources?.find(
      (s) => s.sourceType === "analytics-panel",
    );
    const field = source?.fields.find(
      (entry) => entry.sourceFieldKey === "signups",
    );
    if (!source || !field) throw new Error("Expected a signups field");
    const { property } = await addSourceFieldPropertyAction.run({
      databaseId,
      sourceFieldId: field.id,
    });
    const values = async () =>
      (await read()).items.map(
        (item) =>
          item.properties.find(
            (p) =>
              p.definition.id === property.definition.id &&
              p.editable === false,
          )?.value,
      );
    peer.mockClear();
    expect(await values()).toEqual([11, 22, 33]);
    expect(peer).not.toHaveBeenCalled();
    const sync = () => refresh.run({ databaseId, sourceId: source.id });
    const automatic = () =>
      refresh.run({ databaseId, sourceId: source.id, automatic: true });
    await automatic();
    expect(peer).not.toHaveBeenCalled();
    await getDb()
      .update(schema.contentDatabaseSources)
      .set({ lastRefreshedAt: "2020-01-01T00:00:00.000Z" })
      .where(eq(schema.contentDatabaseSources.id, source.id));
    peer.mockRejectedValueOnce(new Error("Panel unavailable"));
    const earlierRequestTime = new Date(Date.now() - 10_000).toISOString();
    await expect(automatic()).rejects.toThrow("Panel unavailable");
    const sources = await import("./_database-source-utils.js");
    expect(
      await sources.claimReadOnlySourceRefresh({
        sourceId: source.id,
        now: earlierRequestTime,
        analyticsRefresh: "automatic",
      }),
    ).toBeNull();
    await automatic();
    expect(peer).toHaveBeenCalledTimes(1);
    expect(await values()).toEqual([11, 22, 33]);
    peer.mockResolvedValue(panel(44));
    await getDbExec()
      .execute(`CREATE FUNCTION reject_update() RETURNS trigger LANGUAGE plpgsql AS $body$
      BEGIN
        IF NEW.source_type = 'analytics-panel' AND NEW.last_refreshed_at IS DISTINCT FROM OLD.last_refreshed_at THEN
          RAISE EXCEPTION 'Failed updating the refresh time';
        END IF;
        RETURN NEW;
      END;
    $body$`);
    await getDbExec().execute(
      "CREATE TRIGGER reject_update BEFORE UPDATE ON content_database_sources FOR EACH ROW EXECUTE FUNCTION reject_update()",
    );
    try {
      await expect(sync()).rejects.toThrow();
      expect(await values()).toEqual([11, 22, 33]);
    } finally {
      await getDbExec().execute(
        "DROP TRIGGER reject_update ON content_database_sources",
      );
      await getDbExec().execute("DROP FUNCTION reject_update()");
    }
    const readSnapshot = vi.spyOn(
      sources,
      "getContentDatabaseSourceSnapshotById",
    );
    readSnapshot.mockRejectedValueOnce(new Error("Snapshot read failed"));
    await expect(sync()).rejects.toThrow("Snapshot read failed");
    expect(await values()).toEqual([11, 22, 33]);
    readSnapshot.mockRestore();
    const updated = await sync();
    expect(updated.source?.rows).toHaveLength(3);
    expect(await values()).toEqual([44, 22, 33]);
  });
});

describe("bind-content-database-source-field (row-union)", () => {
  it("fails closed when the source field disappears before the bind update", async () => {
    const f = await seedRowUnion();
    const triggerName = `delete_bound_field_${counter}`;
    const functionName = `${triggerName}_fn`;
    await getDbExec().execute(
      `CREATE FUNCTION ${functionName}() RETURNS trigger
       LANGUAGE plpgsql AS $bind$
       BEGIN
         IF OLD.id = '${f.fields.fieldACat}' AND NEW.property_id IS NOT NULL THEN
           DELETE FROM content_database_source_fields WHERE id = OLD.id;
         END IF;
         RETURN NEW;
       END;
       $bind$`,
    );
    await getDbExec().execute(
      `CREATE TRIGGER ${triggerName}
       AFTER UPDATE OF property_id ON content_database_source_fields
       FOR EACH ROW EXECUTE FUNCTION ${functionName}()`,
    );
    try {
      await expect(
        asOwner(() =>
          bindAction.run({
            databaseId: f.databaseId,
            sourceFieldId: f.fields.fieldACat,
            propertyId: f.tagPropertyId,
          }),
        ),
      ).rejects.toThrow(/deleted before its binding could be saved/i);
    } finally {
      await getDbExec().execute(
        `DROP TRIGGER IF EXISTS ${triggerName} ON content_database_source_fields`,
      );
      await getDbExec().execute(`DROP FUNCTION IF EXISTS ${functionName}()`);
    }
  });

  it("removes stable-key claims with memberships owned only by a converted source", async () => {
    const f = await seedRowUnion();
    const db = getDb();
    const [claimedItem] = await db
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.documentId, f.docs.a1));
    const now = new Date().toISOString();
    await db.insert(schema.contentDatabaseItemKeyClaims).values({
      id: `claim_${claimedItem.id}`,
      ownerEmail: OWNER,
      orgId: null,
      databaseId: f.databaseId,
      propertyId: f.tagPropertyId,
      keyValueJson: JSON.stringify("external-a1"),
      itemId: claimedItem.id,
      documentId: f.docs.a1,
      createdAt: now,
      updatedAt: now,
    });

    await removeRowsOwnedOnlyBySource({
      databaseId: f.databaseId,
      sourceId: f.sourceA,
    });

    expect(
      await db
        .select({ id: schema.contentDatabaseItemKeyClaims.id })
        .from(schema.contentDatabaseItemKeyClaims)
        .where(
          eq(schema.contentDatabaseItemKeyClaims.id, `claim_${claimedItem.id}`),
        ),
    ).toEqual([]);
    const remainingItems = await db
      .select({ documentId: schema.contentDatabaseItems.documentId })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, f.databaseId));
    expect(remainingItems).toEqual([{ documentId: f.docs.b1 }]);
  });

  it("backfills only the bound source's rows into the column", async () => {
    const f = await seedRowUnion();
    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldACat,
        propertyId: f.tagPropertyId,
      }),
    );
    expect(await tagValue(f.docs.a1, f.tagPropertyId)).toBe("Alpha");
    expect(await tagValue(f.docs.b1, f.tagPropertyId)).toBeUndefined();
  });

  it("serializes concurrent bind and unbind without mapping/value divergence", async () => {
    const f = await seedRowUnion();
    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldACat,
        propertyId: f.tagPropertyId,
      }),
    );

    await Promise.allSettled([
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldACat,
          propertyId: null,
        }),
      ),
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldACat,
          propertyId: f.tagPropertyId,
        }),
      ),
    ]);

    const [field] = await getDb()
      .select({ propertyId: schema.contentDatabaseSourceFields.propertyId })
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, f.fields.fieldACat));
    if (field.propertyId === null) {
      expect(await tagValue(f.docs.a1, f.tagPropertyId)).toBeUndefined();
      expect(await tagValue(f.docs.a2, f.tagPropertyId)).toBeUndefined();
    } else {
      expect(field.propertyId).toBe(f.tagPropertyId);
      expect(await tagValue(f.docs.a1, f.tagPropertyId)).toBe("Alpha");
      expect(await tagValue(f.docs.a2, f.tagPropertyId)).toBeUndefined();
    }
  });

  it("clears a stale column value when the newly bound field is empty", async () => {
    const f = await seedRowUnion();
    const db = getDb();
    await db.insert(schema.documentPropertyValues).values({
      id: `pv_stale_${f.docs.a2}`,
      ownerEmail: OWNER,
      documentId: f.docs.a2,
      propertyId: f.tagPropertyId,
      valueJson: JSON.stringify("STALE"),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldACat,
        propertyId: f.tagPropertyId,
      }),
    );
    expect(await tagValue(f.docs.a2, f.tagPropertyId)).toBeUndefined();
    expect(await tagValue(f.docs.a1, f.tagPropertyId)).toBe("Alpha");
  });

  it("rejects rebinding a field already bound to another column", async () => {
    const f = await seedRowUnion();
    const db = getDb();
    const otherProp = `prop_other_${f.databaseId}`;
    await db.insert(schema.documentPropertyDefinitions).values({
      id: otherProp,
      ownerEmail: OWNER,
      databaseId: f.databaseId,
      name: "Other",
      type: "text",
      visibility: "always_show",
      optionsJson: "{}",
      position: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldACat,
        propertyId: f.tagPropertyId,
      }),
    );
    await expect(
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldACat,
          propertyId: otherProp,
        }),
      ),
    ).rejects.toThrow(/already bound to another column/i);
  });

  it("rejects a second field from the same source on the same column", async () => {
    const f = await seedRowUnion();
    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldACat,
        propertyId: f.tagPropertyId,
      }),
    );
    await expect(
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldAOther,
          propertyId: f.tagPropertyId,
        }),
      ),
    ).rejects.toThrow(/already feeds this column/i);
  });

  it("serializes concurrent fields from one source competing for one column", async () => {
    const f = await seedRowUnion();
    const results = await Promise.allSettled([
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldACat,
          propertyId: f.tagPropertyId,
        }),
      ),
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldAOther,
          propertyId: f.tagPropertyId,
        }),
      ),
    ]);
    expect(
      results.filter((result) => result.status === "fulfilled"),
    ).toHaveLength(1);

    const mappings = await getDb()
      .select({ id: schema.contentDatabaseSourceFields.id })
      .from(schema.contentDatabaseSourceFields)
      .where(
        and(
          eq(schema.contentDatabaseSourceFields.sourceId, f.sourceA),
          eq(schema.contentDatabaseSourceFields.propertyId, f.tagPropertyId),
        ),
      );
    expect(mappings).toHaveLength(1);
  });

  it("rejects a multi-value field into a text column", async () => {
    const f = await seedRowUnion();
    await expect(
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldALabels,
          propertyId: f.tagPropertyId,
        }),
      ),
    ).rejects.toThrow(/multi-value/i);
  });

  it("rejects binding a property that already owns stable-key claims", async () => {
    const f = await seedRowUnion();
    const db = getDb();
    const [item] = await db
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.documentId, f.docs.a1));
    const now = new Date().toISOString();
    await db.insert(schema.contentDatabaseItemKeyClaims).values({
      id: `claim_${f.databaseId}`,
      ownerEmail: OWNER,
      orgId: null,
      databaseId: f.databaseId,
      propertyId: f.tagPropertyId,
      keyValueJson: '"claimed"',
      itemId: item.id,
      documentId: f.docs.a1,
      createdAt: now,
      updatedAt: now,
    });

    await expect(
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldACat,
          propertyId: f.tagPropertyId,
        }),
      ),
    ).rejects.toThrow(/active stable-key claims/i);
    const [field] = await db
      .select({ propertyId: schema.contentDatabaseSourceFields.propertyId })
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, f.fields.fieldACat));
    expect(field.propertyId).toBeNull();
  });

  it("serializes a real concurrent source binding and property type change", async () => {
    const f = await seedRowUnion();
    const [database] = await getDb()
      .select()
      .from(schema.contentDatabases)
      .where(eq(schema.contentDatabases.id, f.databaseId));
    const [bindResult, configureResult] = await Promise.allSettled([
      asOwner(() =>
        bindAction.run({
          databaseId: f.databaseId,
          sourceFieldId: f.fields.fieldACat,
          propertyId: f.tagPropertyId,
        }),
      ),
      asOwner(() =>
        configureProperty.run({
          id: f.tagPropertyId,
          documentId: database.documentId,
          databaseId: f.databaseId,
          name: "Tag",
          type: "number",
        }),
      ),
    ]);
    expect(
      [bindResult, configureResult].filter(
        (result) => result.status === "fulfilled",
      ),
    ).toHaveLength(1);

    const [field] = await getDb()
      .select({ propertyId: schema.contentDatabaseSourceFields.propertyId })
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, f.fields.fieldACat));
    const [property] = await getDb()
      .select({ type: schema.documentPropertyDefinitions.type })
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.id, f.tagPropertyId));
    if (field.propertyId) {
      expect(field.propertyId).toBe(f.tagPropertyId);
      expect(property.type).toBe("text");
    } else {
      expect(property.type).toBe("number");
    }
  });

  it("allows two different sources to feed one column, then unbinds", async () => {
    const f = await seedRowUnion();
    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldACat,
        propertyId: f.tagPropertyId,
      }),
    );
    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldBCat,
        propertyId: f.tagPropertyId,
      }),
    );
    expect(await tagValue(f.docs.a1, f.tagPropertyId)).toBe("Alpha");
    expect(await tagValue(f.docs.b1, f.tagPropertyId)).toBe("Beta");

    await asOwner(() =>
      bindAction.run({
        databaseId: f.databaseId,
        sourceFieldId: f.fields.fieldACat,
        propertyId: null,
      }),
    );
    const db = getDb();
    const [field] = await db
      .select({ propertyId: schema.contentDatabaseSourceFields.propertyId })
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, f.fields.fieldACat));
    expect(field.propertyId).toBeNull();
    expect(await tagValue(f.docs.a1, f.tagPropertyId)).toBeUndefined();
    expect(await tagValue(f.docs.b1, f.tagPropertyId)).toBe("Beta");
  });
});

describe("add-content-database-source-field-property Builder refresh", () => {
  it("creates an explicitly empty projected field without rereading Builder", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    await Promise.all(
      rows.map((row) =>
        db
          .update(schema.contentDatabaseSourceRows)
          .set({
            sourceValuesJson: JSON.stringify({
              ...JSON.parse(row.sourceValuesJson),
              "data.topics": null,
            }),
          })
          .where(eq(schema.contentDatabaseSourceRows.id, row.id)),
      ),
    );
    const readBuilderEntries = vi.spyOn(
      await import("./_builder-cms-read-client.js"),
      "readBuilderCmsContentEntries",
    );

    const result = await asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );

    expect(readBuilderEntries).not.toHaveBeenCalled();
    expect(result.itemValues).toEqual([]);
    const properties = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, f.databaseId));
    expect(properties).toHaveLength(1);
  });

  it("materializes a projected field without returning unrelated source content", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    const db = getDb();
    const rows = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    await Promise.all(
      rows.map((row, index) =>
        db
          .update(schema.contentDatabaseSourceRows)
          .set({
            sourceValuesJson: JSON.stringify({
              ...JSON.parse(row.sourceValuesJson),
              "data.topics": [
                index === 0 ? "Agent-Native" : "Developer Experience",
              ],
              "_builder.bodyContent": "unrelated".repeat(5_000),
            }),
          })
          .where(eq(schema.contentDatabaseSourceRows.id, row.id)),
      ),
    );
    const readBuilderEntries = vi.spyOn(
      await import("./_builder-cms-read-client.js"),
      "readBuilderCmsContentEntries",
    );

    const result = await asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );

    expect(readBuilderEntries).not.toHaveBeenCalled();
    expect(result.itemValues).toEqual([
      {
        itemId: f.rows[0].itemId,
        documentId: f.rows[0].documentId,
        value: ["agent-native"],
      },
      {
        itemId: f.rows[1].itemId,
        documentId: f.rows[1].documentId,
        value: ["developer-experience"],
      },
    ]);
    expect(JSON.stringify(result)).not.toContain("_builder.bodyContent");
    expect(JSON.stringify(result)).not.toContain("unrelated");
  });

  it("materializes 584 already-projected rows without rereading Builder", async () => {
    const f = await seedStaleBuilderTopicsSnapshot(584);
    const db = getDb();
    await db
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: JSON.stringify({
          "data.topics": ["Agent-Native"],
          "_builder.bodyContent": "unrelated".repeat(500),
        }),
      })
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    const readBuilderEntries = vi.spyOn(
      await import("./_builder-cms-read-client.js"),
      "readBuilderCmsContentEntries",
    );

    const result = await asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );

    expect(readBuilderEntries).not.toHaveBeenCalled();
    expect(result.itemValues).toHaveLength(584);
    expect(result.itemValues[0]?.value).toEqual(["agent-native"]);
    expect(JSON.stringify(result)).not.toContain("_builder.bodyContent");
    const propertyValues = await db
      .select()
      .from(schema.documentPropertyValues)
      .where(
        eq(
          schema.documentPropertyValues.propertyId,
          result.property.definition.id,
        ),
      );
    expect(propertyValues).toHaveLength(584);
  });

  it("preserves concurrent Builder row changes while creating a property", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    const db = getDb();
    const [row] = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(
        eq(schema.contentDatabaseSourceRows.sourceRowId, f.rows[0].entryId),
      );
    const originalSourceRows = (
      await db
        .select({
          id: schema.contentDatabaseSourceRows.id,
          sourceValuesJson: schema.contentDatabaseSourceRows.sourceValuesJson,
        })
        .from(schema.contentDatabaseSourceRows)
        .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId))
    ).sort((left, right) => left.id.localeCompare(right.id));
    let sourceRowsAfterConflict: typeof originalSourceRows | null = null;
    const readBuilderEntries = vi
      .spyOn(
        await import("./_builder-cms-read-client.js"),
        "readBuilderCmsContentEntries",
      )
      .mockResolvedValue({
        state: "live" as const,
        entries: f.rows.map((entry) => ({
          id: entry.entryId,
          model: "blog-article",
          title: entry.title,
          urlPath: `/${entry.entryId}`,
          updatedAt: f.now,
          sourceValues: { "data.topics": ["Developer Experience"] },
        })),
        fetchedAt: f.now,
        message: null,
        progress: {
          requestedLimit: 500,
          pageSize: 100,
          startOffset: 0,
          nextOffset: 2,
          fetchedEntryCount: 2,
          hasMore: false,
          partial: false,
          readMode: "builder-api" as const,
        },
      });
    const concurrentSourceValues = {
      ...JSON.parse(row.sourceValuesJson),
      "data.concurrent": "preserve me",
      "data.topics": ["Agent-Native"],
    };
    const originalTransaction = db.transaction.bind(db);
    vi.spyOn(db, "transaction").mockImplementation((run) =>
      originalTransaction(run).catch(async (error) => {
        if (
          !(error instanceof Error) ||
          error.name !== "BuilderSourceRowConflictError"
        ) {
          throw error;
        }
        sourceRowsAfterConflict = (
          await db
            .select({
              id: schema.contentDatabaseSourceRows.id,
              sourceValuesJson:
                schema.contentDatabaseSourceRows.sourceValuesJson,
            })
            .from(schema.contentDatabaseSourceRows)
            .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId))
        ).sort((left, right) => left.id.localeCompare(right.id));
        await db
          .update(schema.contentDatabaseSourceRows)
          .set({
            sourceValuesJson: JSON.stringify(concurrentSourceValues),
            updatedAt: new Date().toISOString(),
          })
          .where(eq(schema.contentDatabaseSourceRows.id, row.id));
        throw error;
      }),
    );
    sourceRowLock.beforeNextLock = async (tx) => {
      await tx
        .update(schema.contentDatabaseSourceRows)
        .set({
          sourceValuesJson: JSON.stringify(concurrentSourceValues),
          updatedAt: new Date().toISOString(),
        })
        .where(eq(schema.contentDatabaseSourceRows.id, row.id));
    };

    const result = await asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );

    expect(sourceRowsAfterConflict).toEqual(originalSourceRows);
    const definitions = await db
      .select({ id: schema.documentPropertyDefinitions.id })
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, f.databaseId));
    expect(definitions).toEqual([{ id: result.property.definition.id }]);
    expect(readBuilderEntries).toHaveBeenCalledOnce();
    expect(result.itemValues).toEqual([
      {
        itemId: f.rows[0].itemId,
        documentId: f.rows[0].documentId,
        value: ["agent-native"],
      },
      {
        itemId: f.rows[1].itemId,
        documentId: f.rows[1].documentId,
        value: ["developer-experience"],
      },
    ]);
    const [updatedRow] = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.id, row.id));
    expect(JSON.parse(updatedRow.sourceValuesJson)).toMatchObject({
      "data.concurrent": "preserve me",
      "data.topics": ["Agent-Native"],
    });
  });

  it("refreshes a stale Builder snapshot before creating and populating a Topics property", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    const db = getDb();
    const [source] = await db
      .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, f.sourceId));
    await db
      .update(schema.contentDatabaseSources)
      .set({
        metadataJson: JSON.stringify({
          ...JSON.parse(source.metadataJson),
          builderSpacePublicKey: "source-space",
          connectionId: "source-connection",
        }),
      })
      .where(eq(schema.contentDatabaseSources.id, f.sourceId));
    const readBuilderEntries = vi
      .spyOn(
        await import("./_builder-cms-read-client.js"),
        "readBuilderCmsContentEntries",
      )
      .mockResolvedValue({
        state: "live" as const,
        entries: [
          {
            id: f.rows[0].entryId,
            model: "blog-article",
            title: f.rows[0].title,
            urlPath: "/first-article",
            updatedAt: f.now,
            sourceValues: { "data.topics": ["Agent-Native"] },
          },
          {
            id: f.rows[1].entryId,
            model: "blog-article",
            title: f.rows[1].title,
            urlPath: "/second-article",
            updatedAt: f.now,
            sourceValues: { "data.topics": ["Developer Experience"] },
          },
        ],
        fetchedAt: f.now,
        message: null,
        progress: {
          requestedLimit: 500,
          pageSize: 100,
          startOffset: 0,
          nextOffset: 2,
          fetchedEntryCount: 2,
          hasMore: false,
          partial: false,
          readMode: "builder-api" as const,
        },
      });

    const result = await asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );

    expect(readBuilderEntries).toHaveBeenCalledOnce();
    expect(readBuilderEntries).toHaveBeenCalledWith({
      model: "blog-article",
      expectedSourceSpace: "source-space",
      expectedSourceConnectionId: "source-connection",
      fieldPaths: ["data.topics"],
      limit: 500,
      offset: 0,
      requireBoundOAuth: true,
    });
    expect(result.itemValues).toEqual([
      {
        itemId: f.rows[0].itemId,
        documentId: f.rows[0].documentId,
        value: ["agent-native"],
      },
      {
        itemId: f.rows[1].itemId,
        documentId: f.rows[1].documentId,
        value: ["developer-experience"],
      },
    ]);

    const sourceRows = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    expect(
      sourceRows.map((row) => {
        return JSON.parse(row.sourceValuesJson)["data.topics"];
      }),
    ).toEqual([["Agent-Native"], ["Developer Experience"]]);
    const properties = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, f.databaseId));
    const mappedFields = await db
      .select()
      .from(schema.contentDatabaseSourceFields)
      .where(
        and(
          eq(schema.contentDatabaseSourceFields.sourceId, f.sourceId),
          eq(
            schema.contentDatabaseSourceFields.propertyId,
            result.property.definition.id,
          ),
        ),
      );
    const propertyValues = await db
      .select()
      .from(schema.documentPropertyValues)
      .where(
        eq(
          schema.documentPropertyValues.propertyId,
          result.property.definition.id,
        ),
      );
    expect(properties).toHaveLength(1);
    expect(mappedFields).toHaveLength(1);
    expect(propertyValues).toHaveLength(2);
  });

  it("hydrates only the selected field across all 597 stored rows without restarting or pruning", async () => {
    const f = await seedStaleBuilderTopicsSnapshot(597);
    const db = getDb();
    const storedRows = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    const rowIndexByEntryId = new Map(
      f.rows.map((row, index) => [row.entryId, index]),
    );
    await Promise.all(
      storedRows.map((row) => {
        const index = rowIndexByEntryId.get(row.sourceRowId);
        if (index === undefined) throw new Error("Unknown seeded source row.");
        return db
          .update(schema.contentDatabaseSourceRows)
          .set({
            sourceValuesJson: JSON.stringify({
              "data.title": f.rows[index].title,
              "data.tags": [`stored-tag-${index + 1}`],
            }),
          })
          .where(eq(schema.contentDatabaseSourceRows.id, row.id));
      }),
    );

    const [source] = await db
      .select({ metadataJson: schema.contentDatabaseSources.metadataJson })
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, f.sourceId));
    await db
      .update(schema.contentDatabaseSources)
      .set({
        metadataJson: JSON.stringify({
          ...JSON.parse(source.metadataJson),
          builderSpacePublicKey: "source-space",
          connectionId: "source-connection",
        }),
      })
      .where(eq(schema.contentDatabaseSources.id, f.sourceId));
    vi.spyOn(
      await import("@agent-native/core/server"),
      "resolveBuilderRequestAuthorization",
    ).mockResolvedValue({
      token: "general-oauth-token",
      authorization: "Bearer general-oauth-token",
      source: "oauth",
      oauthResource: "general",
      oauthSelectedPublicKey: "source-space",
      oauthConnectionId: "source-connection",
    });

    const remoteEntries = f.rows.map((row, index) => ({
      id: row.entryId,
      modelId: "model-uuid",
      data: {
        title: `Remote ${row.title}`,
        tags: [`remote-tag-${index + 1}`],
        topics: [index % 2 === 0 ? "Agent-Native" : "Developer Experience"],
      },
    }));
    const requests: Array<{ limit: number; offset: number }> = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
      const url =
        input instanceof URL
          ? input
          : new URL(typeof input === "string" ? input : input.url);
      if (url.pathname === "/api/v1/models") {
        return new Response(
          JSON.stringify({
            models: [{ id: "model-uuid", name: "blog-article", fields: [] }],
          }),
          { status: 200 },
        );
      }
      const limit = Number(url.searchParams.get("limit"));
      const offset = Number(url.searchParams.get("offset"));
      requests.push({ limit, offset });
      return new Response(
        JSON.stringify({
          results: remoteEntries.slice(offset, offset + limit),
          totalCount: remoteEntries.length,
        }),
        { status: 200 },
      );
    });

    const result = await asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );

    expect(requests).toEqual([
      { limit: 100, offset: 0 },
      { limit: 101, offset: 99 },
      { limit: 101, offset: 199 },
      { limit: 101, offset: 299 },
      { limit: 101, offset: 399 },
      { limit: 98, offset: 499 },
    ]);
    expect(requests.filter((request) => request.offset === 0)).toHaveLength(1);
    expect(result.itemValues).toHaveLength(597);

    const sourceRowsAfter = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    expect(sourceRowsAfter).toHaveLength(597);
    const valuesBySourceRowId = new Map(
      sourceRowsAfter.map((row) => [
        row.sourceRowId,
        JSON.parse(row.sourceValuesJson) as Record<string, unknown>,
      ]),
    );
    for (const [index, row] of f.rows.entries()) {
      expect(valuesBySourceRowId.get(row.entryId)).toEqual({
        "data.title": row.title,
        "data.tags": [`stored-tag-${index + 1}`],
        "data.topics": [
          index % 2 === 0 ? "Agent-Native" : "Developer Experience",
        ],
      });
    }

    const items = await db
      .select({ id: schema.contentDatabaseItems.id })
      .from(schema.contentDatabaseItems)
      .where(eq(schema.contentDatabaseItems.databaseId, f.databaseId));
    const propertyValues = await db
      .select()
      .from(schema.documentPropertyValues)
      .where(
        eq(
          schema.documentPropertyValues.propertyId,
          result.property.definition.id,
        ),
      );
    expect(items).toHaveLength(597);
    expect(propertyValues).toHaveLength(597);
  });

  it("preserves a concurrent source field update while refreshing Topics", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    let notifyBuilderReadStarted: () => void = () => {};
    const builderReadStarted = new Promise<void>((resolve) => {
      notifyBuilderReadStarted = resolve;
    });
    let releaseBuilderRead: () => void = () => {};
    const builderReadReleased = new Promise<void>((resolve) => {
      releaseBuilderRead = resolve;
    });
    vi.spyOn(
      await import("./_builder-cms-read-client.js"),
      "readBuilderCmsContentEntries",
    ).mockImplementation(async () => {
      notifyBuilderReadStarted();
      await builderReadReleased;
      return {
        state: "live" as const,
        entries: [
          {
            id: f.rows[0].entryId,
            model: "blog-article",
            title: f.rows[0].title,
            urlPath: "/first-article",
            updatedAt: f.now,
            sourceValues: { "data.topics": ["Agent-Native"] },
          },
          {
            id: f.rows[1].entryId,
            model: "blog-article",
            title: f.rows[1].title,
            urlPath: "/second-article",
            updatedAt: f.now,
            sourceValues: { "data.topics": ["Developer Experience"] },
          },
        ],
        fetchedAt: f.now,
        message: null,
        progress: {
          requestedLimit: 500,
          pageSize: 100,
          startOffset: 0,
          nextOffset: 2,
          fetchedEntryCount: 2,
          hasMore: false,
          partial: false,
          readMode: "builder-api" as const,
        },
      };
    });

    const addPromise = asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );
    await builderReadStarted;

    const db = getDb();
    const [rowDuringRead] = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(
        eq(schema.contentDatabaseSourceRows.sourceRowId, f.rows[0].entryId),
      );
    await db
      .update(schema.contentDatabaseSourceRows)
      .set({
        sourceValuesJson: JSON.stringify({
          ...JSON.parse(rowDuringRead.sourceValuesJson),
          "data.concurrent": "preserve me",
        }),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.contentDatabaseSourceRows.id, rowDuringRead.id));
    releaseBuilderRead();

    const result = await addPromise;
    expect(result.itemValues).toHaveLength(2);
    const rowsAfterAdd = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    const valuesBySourceRowId = new Map(
      rowsAfterAdd.map((row) => [
        row.sourceRowId,
        JSON.parse(row.sourceValuesJson) as Record<string, unknown>,
      ]),
    );
    expect(valuesBySourceRowId.get(f.rows[0].entryId)).toMatchObject({
      "data.concurrent": "preserve me",
      "data.topics": ["Agent-Native"],
    });
    expect(valuesBySourceRowId.get(f.rows[1].entryId)).toMatchObject({
      "data.topics": ["Developer Experience"],
    });
  });

  it("uses current Builder metadata when it changes during the field refresh", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    const db = getDb();
    await db
      .update(schema.contentDatabaseSourceFields)
      .set({ sourceFieldType: "text" })
      .where(eq(schema.contentDatabaseSourceFields.id, f.fieldId));

    let notifyBuilderReadStarted: () => void = () => {};
    const builderReadStarted = new Promise<void>((resolve) => {
      notifyBuilderReadStarted = resolve;
    });
    let releaseBuilderRead: () => void = () => {};
    const builderReadReleased = new Promise<void>((resolve) => {
      releaseBuilderRead = resolve;
    });
    vi.spyOn(
      await import("./_builder-cms-read-client.js"),
      "readBuilderCmsContentEntries",
    ).mockImplementation(async () => {
      notifyBuilderReadStarted();
      await builderReadReleased;
      return {
        state: "live" as const,
        entries: f.rows.map((row) => ({
          id: row.entryId,
          model: "blog-article",
          title: row.title,
          urlPath: `/${row.entryId}`,
          updatedAt: f.now,
          sourceValues: { "data.topics": "Current Choice" },
        })),
        fetchedAt: f.now,
        message: null,
        progress: {
          requestedLimit: 500,
          pageSize: 100,
          startOffset: 0,
          nextOffset: 2,
          fetchedEntryCount: 2,
          hasMore: false,
          partial: false,
          readMode: "builder-api" as const,
        },
      };
    });

    const addPromise = asOwner(() =>
      addSourceFieldPropertyAction.run({
        documentId: f.databaseDocId,
        sourceFieldId: f.fieldId,
      }),
    );
    await builderReadStarted;

    await db
      .update(schema.contentDatabaseSources)
      .set({
        metadataJson: JSON.stringify({
          builderModelFields: [
            {
              name: "topics",
              label: "Topics",
              type: "string",
              inputType: "select",
              options: ["Current Choice", "Second Choice"],
            },
          ],
        }),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(schema.contentDatabaseSources.id, f.sourceId));
    releaseBuilderRead();

    const result = await addPromise;
    expect(result.property.definition.type).toBe("select");
    expect(result.property.definition.options.options).toEqual([
      { id: "current-choice", name: "Current Choice", color: "blue" },
      { id: "second-choice", name: "Second Choice", color: "green" },
    ]);
    expect(result.itemValues).toEqual(
      f.rows.map((row) => ({
        itemId: row.itemId,
        documentId: row.documentId,
        value: "current-choice",
      })),
    );

    const [property] = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(
        eq(
          schema.documentPropertyDefinitions.id,
          result.property.definition.id,
        ),
      );
    expect(property.type).toBe("select");
    expect(JSON.parse(property.optionsJson)).toEqual(
      result.property.definition.options,
    );
  });

  it("leaves every local write untouched when Builder omits a stored row", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    vi.spyOn(
      await import("./_builder-cms-read-client.js"),
      "readBuilderCmsContentEntries",
    ).mockResolvedValue({
      state: "live" as const,
      entries: [
        {
          id: f.rows[0].entryId,
          model: "blog-article",
          title: f.rows[0].title,
          urlPath: "/first-article",
          updatedAt: f.now,
          sourceValues: { "data.topics": ["Agent-Native"] },
        },
      ],
      fetchedAt: f.now,
      message: null,
      progress: {
        requestedLimit: 500,
        pageSize: 100,
        startOffset: 0,
        nextOffset: 1,
        fetchedEntryCount: 1,
        hasMore: false,
        partial: false,
        readMode: "builder-api" as const,
      },
    });

    await expect(
      asOwner(() =>
        addSourceFieldPropertyAction.run({
          documentId: f.databaseDocId,
          sourceFieldId: f.fieldId,
        }),
      ),
    ).rejects.toThrow(/every stored source row/i);

    const db = getDb();
    const properties = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, f.databaseId));
    const [field] = await db
      .select()
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, f.fieldId));
    const [source] = await db
      .select()
      .from(schema.contentDatabaseSources)
      .where(eq(schema.contentDatabaseSources.id, f.sourceId));
    const propertyValues = await db
      .select()
      .from(schema.documentPropertyValues)
      .where(
        inArray(
          schema.documentPropertyValues.documentId,
          f.rows.map((row) => row.documentId),
        ),
      );
    const sourceRows = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    expect(properties).toHaveLength(0);
    expect(field).toMatchObject({
      propertyId: null,
      localFieldKey: "data.topics",
      updatedAt: f.now,
    });
    expect(source.updatedAt).toBe(f.now);
    expect(propertyValues).toHaveLength(0);
    expect(sourceRows.map((row) => JSON.parse(row.sourceValuesJson))).toEqual(
      f.rows.map((row) => ({ "data.title": row.title })),
    );
    expect(sourceRows.every((row) => row.updatedAt === f.now)).toBe(true);
  });

  it("leaves no property, mapping, values, or snapshot mutation when the Builder read fails", async () => {
    const f = await seedStaleBuilderTopicsSnapshot();
    vi.spyOn(
      await import("./_builder-cms-read-client.js"),
      "readBuilderCmsContentEntries",
    ).mockResolvedValue({
      state: "error",
      entries: [],
      fetchedAt: f.now,
      message: "Builder CMS read failed for test.",
      progress: {
        requestedLimit: 500,
        pageSize: 100,
        startOffset: 0,
        nextOffset: 0,
        fetchedEntryCount: 0,
        hasMore: false,
        partial: false,
        readMode: "builder-api",
      },
    });

    await expect(
      asOwner(() =>
        addSourceFieldPropertyAction.run({
          documentId: f.databaseDocId,
          sourceFieldId: f.fieldId,
        }),
      ),
    ).rejects.toThrow("Builder CMS read failed for test.");

    const db = getDb();
    const properties = await db
      .select()
      .from(schema.documentPropertyDefinitions)
      .where(eq(schema.documentPropertyDefinitions.databaseId, f.databaseId));
    const [field] = await db
      .select()
      .from(schema.contentDatabaseSourceFields)
      .where(eq(schema.contentDatabaseSourceFields.id, f.fieldId));
    const propertyValues = await db
      .select()
      .from(schema.documentPropertyValues)
      .where(
        inArray(
          schema.documentPropertyValues.documentId,
          f.rows.map((row) => row.documentId),
        ),
      );
    const sourceRows = await db
      .select()
      .from(schema.contentDatabaseSourceRows)
      .where(eq(schema.contentDatabaseSourceRows.sourceId, f.sourceId));
    expect(properties).toHaveLength(0);
    expect(field.propertyId).toBeNull();
    expect(propertyValues).toHaveLength(0);
    expect(
      sourceRows.every(
        (row) => !("data.topics" in JSON.parse(row.sourceValuesJson)),
      ),
    ).toBe(true);
  });
});

it("creates a property from a source field resolved by stable key when the field id is stale", async () => {
  const db = getDb();
  const now = new Date().toISOString();
  const suffix = `${++counter}_${Math.random().toString(36).slice(2, 7)}`;
  const databaseId = `db_stale_add_${suffix}`;
  const databaseDocId = `doc_${databaseId}`;
  const sourceId = `src_stale_add_${suffix}`;
  const fieldId = `field_fresh_${suffix}`;

  await db.insert(schema.documents).values({
    id: databaseDocId,
    ownerEmail: OWNER,
    title: "Stale source field DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail: OWNER,
    documentId: databaseDocId,
    title: "Stale source field DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSources).values({
    id: sourceId,
    ownerEmail: OWNER,
    databaseId,
    sourceType: "builder-cms",
    sourceName: "Blog",
    sourceTable: "blog",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: fieldId,
    ownerEmail: OWNER,
    sourceId,
    propertyId: null,
    localFieldKey: "data.author",
    sourceFieldKey: "data.author",
    sourceFieldLabel: "Author",
    sourceFieldType: "text",
    mappingType: "property",
    writeOwner: "source",
    readOnly: 0,
    provenance: "Builder model field",
    freshness: "fresh",
    createdAt: now,
    updatedAt: now,
  });

  const result = await asOwner(() =>
    addSourceFieldPropertyAction.run({
      documentId: databaseDocId,
      sourceFieldId: `stale_${fieldId}`,
      sourceId,
      sourceFieldKey: "data.author",
    }),
  );

  expect(result.sourceField.id).toBe(fieldId);
  expect(result.sourceField.propertyId).toBe(result.property.definition.id);
  const [field] = await db
    .select()
    .from(schema.contentDatabaseSourceFields)
    .where(eq(schema.contentDatabaseSourceFields.id, fieldId));
  expect(field.propertyId).toBe(result.property.definition.id);
});

it("creates a multi-select property with Builder options for constrained tag fields", async () => {
  const db = getDb();
  const now = new Date().toISOString();
  const suffix = `${++counter}_${Math.random().toString(36).slice(2, 7)}`;
  const databaseId = `db_topics_${suffix}`;
  const databaseDocId = `doc_${databaseId}`;
  const sourceId = `src_topics_${suffix}`;
  const fieldId = `field_topics_${suffix}`;
  const itemId = `item_topics_${suffix}`;
  const rowDocumentId = `doc_topics_${suffix}`;

  await db.insert(schema.documents).values([
    {
      id: databaseDocId,
      ownerEmail: OWNER,
      title: "Builder topics DB",
      createdAt: now,
      updatedAt: now,
    },
    {
      id: rowDocumentId,
      ownerEmail: OWNER,
      title: "Building Without the Handoffs",
      createdAt: now,
      updatedAt: now,
    },
  ]);
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail: OWNER,
    documentId: databaseDocId,
    title: "Builder topics DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseItems).values({
    id: itemId,
    ownerEmail: OWNER,
    databaseId,
    documentId: rowDocumentId,
    position: 0,
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSources).values({
    id: sourceId,
    ownerEmail: OWNER,
    databaseId,
    sourceType: "builder-cms",
    sourceName: "Builder blog",
    sourceTable: "blog-article",
    metadataJson: JSON.stringify({
      builderModelFields: [
        {
          name: "topics",
          label: 'Topics (new, will override any "Topic")',
          type: "list",
          inputType: "tags",
          required: false,
          options: [
            "Headless CMS",
            "Governance &amp; Security",
            "Developer Experience",
          ],
        },
      ],
    }),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: fieldId,
    ownerEmail: OWNER,
    sourceId,
    propertyId: null,
    localFieldKey: "data.topics",
    sourceFieldKey: "data.topics",
    sourceFieldLabel: 'Topics (new, will override any "Topic")',
    sourceFieldType: "list",
    mappingType: "property",
    writeOwner: "source",
    readOnly: 0,
    provenance: "Builder model field",
    freshness: "fresh",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceRows).values({
    id: `row_topics_${suffix}`,
    ownerEmail: OWNER,
    sourceId,
    databaseItemId: itemId,
    documentId: rowDocumentId,
    sourceRowId: "builder-topic-row",
    sourceQualifiedId: "builder-cms://blog-article/builder-topic-row",
    sourceDisplayKey: "Building Without the Handoffs",
    sourceValuesJson: JSON.stringify({
      "data.topics": ["Headless CMS", "Governance &amp; Security"],
    }),
    createdAt: now,
    updatedAt: now,
  });

  const result = await asOwner(() =>
    addSourceFieldPropertyAction.run({
      documentId: databaseDocId,
      sourceFieldId: fieldId,
    }),
  );

  expect(result.property.definition.type).toBe("multi_select");
  expect(
    result.property.definition.options.options?.map((o) => o.name),
  ).toEqual([
    "Headless CMS",
    "Governance &amp; Security",
    "Developer Experience",
  ]);
  expect(result.itemValues).toEqual([
    {
      itemId,
      documentId: rowDocumentId,
      value: ["headless-cms", "governance-amp-security"],
    },
  ]);
  expect(await tagValue(rowDocumentId, result.property.definition.id)).toEqual([
    "headless-cms",
    "governance-amp-security",
  ]);
});

it("keeps unknown list source fields conservative when Builder does not describe choices", async () => {
  const db = getDb();
  const now = new Date().toISOString();
  const suffix = `${++counter}_${Math.random().toString(36).slice(2, 7)}`;
  const databaseId = `db_unknown_list_${suffix}`;
  const databaseDocId = `doc_${databaseId}`;
  const sourceId = `src_unknown_list_${suffix}`;
  const fieldId = `field_unknown_list_${suffix}`;

  await db.insert(schema.documents).values({
    id: databaseDocId,
    ownerEmail: OWNER,
    title: "Unknown list DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabases).values({
    id: databaseId,
    ownerEmail: OWNER,
    documentId: databaseDocId,
    title: "Unknown list DB",
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSources).values({
    id: sourceId,
    ownerEmail: OWNER,
    databaseId,
    sourceType: "builder-cms",
    sourceName: "Builder blog",
    sourceTable: "blog-article",
    metadataJson: JSON.stringify({
      builderModelFields: [
        {
          name: "relatedLinks",
          type: "list",
          required: false,
        },
      ],
    }),
    createdAt: now,
    updatedAt: now,
  });
  await db.insert(schema.contentDatabaseSourceFields).values({
    id: fieldId,
    ownerEmail: OWNER,
    sourceId,
    propertyId: null,
    localFieldKey: "data.relatedLinks",
    sourceFieldKey: "data.relatedLinks",
    sourceFieldLabel: "Related Links",
    sourceFieldType: "list",
    mappingType: "property",
    writeOwner: "source",
    readOnly: 0,
    provenance: "Builder model field",
    freshness: "fresh",
    createdAt: now,
    updatedAt: now,
  });

  const result = await asOwner(() =>
    addSourceFieldPropertyAction.run({
      documentId: databaseDocId,
      sourceFieldId: fieldId,
    }),
  );

  expect(result.property.definition.type).toBe("text");
  expect(result.property.definition.options).toEqual({});
});
