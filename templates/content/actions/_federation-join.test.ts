import { describe, expect, it } from "vitest";

import type {
  ContentDatabaseItem,
  ContentDatabaseSource,
  ContentDatabaseSourceFederation,
  ContentDatabaseSourceRole,
  ContentDatabaseSourceRow,
} from "../shared/api";
import {
  applyFederatedOverlayValues,
  computeNormalizedKey,
  federateSources,
} from "./_federation-join";

function item(documentId: string): ContentDatabaseItem {
  return {
    id: `item-${documentId}`,
    databaseId: "db",
    document: { id: documentId } as ContentDatabaseItem["document"],
    position: 0,
    properties: [],
  };
}

function row(
  documentId: string,
  values: Record<string, string>,
): ContentDatabaseSourceRow {
  return {
    id: `row-${documentId}`,
    databaseItemId: `item-${documentId}`,
    documentId,
    sourceRowId: `srow-${documentId}`,
    sourceQualifiedId: `q-${documentId}`,
    sourceDisplayKey: documentId,
    sourceValues: values,
    provenance: "test",
    syncState: "linked",
    freshness: "fresh",
    lastSyncedAt: null,
    lastSourceUpdatedAt: null,
  };
}

function federation(
  role: ContentDatabaseSourceRole,
  keyField: string,
  formula: string,
): ContentDatabaseSourceFederation {
  return {
    role,
    keyField,
    normalizationFormula: formula,
    join: {
      kind: "identity",
      collection: null,
      localExpr: "{canonical}",
      remoteKeyField: keyField,
      normalizationFormula: formula,
    },
  };
}

function source(args: {
  id: string;
  rows: ContentDatabaseSourceRow[];
  federation?: ContentDatabaseSourceFederation;
}): ContentDatabaseSource {
  return {
    id: args.id,
    databaseId: "db",
    sourceType: "builder-cms",
    sourceName: args.id,
    sourceTable: args.id,
    syncState: "linked",
    freshness: "fresh",
    lastRefreshedAt: null,
    lastSourceUpdatedAt: null,
    lastError: null,
    capabilities: {} as ContentDatabaseSource["capabilities"],
    metadata: {
      primaryKey: "id",
      titleField: "title",
      federation: args.federation,
    },
    fields: [],
    rows: args.rows,
    changeSets: [],
  };
}

describe("computeNormalizedKey", () => {
  it("normalizes a host-qualified URL to a bare slug", () => {
    expect(
      computeNormalizedKey({
        normalizationFormula: 'replace(striphost({url}), "/blog/", "")',
        sourceValues: { url: "https://site.com/blog/foo" },
      }),
    ).toBe("foo");
  });

  it("returns null for a missing or empty key", () => {
    expect(
      computeNormalizedKey({
        normalizationFormula: "{url}",
        sourceValues: undefined,
      }),
    ).toBeNull();
    expect(
      computeNormalizedKey({
        normalizationFormula: "trim({url})",
        sourceValues: { url: "   " },
      }),
    ).toBeNull();
  });
});

describe("federateSources", () => {
  const primaryFormula = 'replace({data.url}, "/blog/", "")';
  const secondaryFormula = 'replace(striphost({url}), "/blog/", "")';

  it("uses current local properties even for new rows and flags conflicting details", () => {
    const primary = source({
      id: "local",
      federation: federation("primary", "link", "striphost({link})"),
      rows: [row("old", { link: "/old" })],
    });
    primary.sourceType = "mock-local";
    primary.sourceTable = primary.databaseId;
    const secondary = source({
      id: "counts",
      federation: federation("secondary", "path", "striphost({path})"),
      rows: [
        row("a", { path: "/alpha" }),
        row("b", { path: "https://example.org/alpha" }),
        row("c", { path: "/beta" }),
        row("d", { path: " " }),
      ],
    });
    const local = (id: string, value: string) => ({
      ...item(id),
      properties: [
        { definition: { id: "link" }, value },
      ] as ContentDatabaseItem["properties"],
    });
    const [old, added, empty] = federateSources({
      items: [
        local("old", "/alpha"),
        local("new", "/beta"),
        local("blank", ""),
      ],
      sources: [secondary, primary],
    });
    expect(old?.ambiguousSourceIds).toEqual(["counts"]);
    expect(old?.sourceOverlays).toBeUndefined();
    expect(added?.sourceOverlays?.[0]?.sourceRowId).toBe("srow-c");
    expect(empty?.sourceOverlays).toBeUndefined();
    expect(empty?.canonicalKey).toBeNull();
  });

  it("overlays matching secondary rows and drops orphan keys", () => {
    const items = [item("doc-foo"), item("doc-bar")];
    const primary = source({
      id: "builder",
      federation: federation("primary", "data.url", primaryFormula),
      rows: [
        row("doc-foo", { "data.url": "/blog/foo" }),
        row("doc-bar", { "data.url": "/blog/bar" }),
      ],
    });
    const secondary = source({
      id: "notion",
      federation: federation("secondary", "url", secondaryFormula),
      rows: [
        row("", { url: "https://site.com/blog/foo" }),
        row("", { url: "https://site.com/blog/qux" }),
      ],
    });

    const result = federateSources({ items, sources: [primary, secondary] });

    expect(result).toHaveLength(2);
    const foo = result.find((r) => r.document.id === "doc-foo")!;
    const bar = result.find((r) => r.document.id === "doc-bar")!;
    expect(foo.canonicalKey).toBe("foo");
    expect(foo.sourceOverlays).toHaveLength(1);
    expect(foo.sourceOverlays?.[0]).toMatchObject({
      sourceId: "notion",
      values: { url: "https://site.com/blog/foo" },
    });
    expect(bar.canonicalKey).toBe("bar");
    expect(bar.sourceOverlays).toBeUndefined();
    expect(result.some((r) => r.document.id.includes("qux"))).toBe(false);
  });

  it("leaves items unchanged when only one source and no federation", () => {
    const items = [item("doc-foo")];
    const primary = source({
      id: "builder",
      rows: [row("doc-foo", { "data.url": "/blog/foo" })],
    });
    const result = federateSources({ items, sources: [primary] });
    expect(result[0].canonicalKey).toBeUndefined();
    expect(result[0].sourceOverlays).toBeUndefined();
    expect(result[0].sourceRecord?.documentId).toBe("doc-foo");
  });

  it("does not overlay when the canonical key is un-joinable", () => {
    const items = [item("doc-empty")];
    const primary = source({
      id: "builder",
      federation: federation("primary", "data.url", "trim({data.url})"),
      rows: [row("doc-empty", { "data.url": "   " })],
    });
    const secondary = source({
      id: "notion",
      federation: federation("secondary", "url", "trim({url})"),
      rows: [row("", { url: "   " })],
    });
    const result = federateSources({ items, sources: [primary, secondary] });
    expect(result[0].canonicalKey).toBeNull();
    expect(result[0].sourceOverlays).toBeUndefined();
  });
});

describe("applyFederatedOverlayValues", () => {
  it("keeps only unambiguous local-owned mappings editable", () => {
    const localProperty = {
      definition: { id: "local-property" },
      value: "Local value",
      editable: true,
    } as ContentDatabaseItem["properties"][number];
    const local = source({ id: "local", rows: [] });
    local.fields = [
      {
        id: "local-field",
        propertyId: "local-property",
        propertyName: "Local field",
        localFieldKey: "local-property",
        sourceFieldKey: "local-property",
        sourceFieldLabel: "Local field",
        sourceFieldType: "text",
        mappingType: "property",
        writeOwner: "local",
        readOnly: false,
        provenance: "test",
        freshness: "fresh",
        lastSyncedAt: null,
      },
    ];

    expect(
      applyFederatedOverlayValues(
        [{ ...item("doc-local"), properties: [localProperty] }],
        [local],
      )[0].properties[0],
    ).toMatchObject({ value: "Local value", editable: true });

    const blocking = source({ id: "blocking", rows: [] });
    blocking.fields = [
      {
        ...local.fields[0],
        id: "source-field",
        writeOwner: "source",
      },
    ];
    expect(
      applyFederatedOverlayValues(
        [{ ...item("doc-blocked"), properties: [localProperty] }],
        [local, blocking],
      )[0].properties[0],
    ).toMatchObject({ value: "Local value", editable: false });
  });

  it("keeps an overlay-provided value noneditable even with local metadata", () => {
    const local = source({ id: "local", rows: [] });
    local.fields = [
      {
        id: "local-field",
        propertyId: "local-property",
        propertyName: "Local field",
        localFieldKey: "local-property",
        sourceFieldKey: "local-property",
        sourceFieldLabel: "Local field",
        sourceFieldType: "text",
        mappingType: "property",
        writeOwner: "local",
        readOnly: false,
        provenance: "test",
        freshness: "fresh",
        lastSyncedAt: null,
      },
    ];
    const overlaid = {
      ...item("doc-overlay"),
      properties: [
        {
          definition: { id: "local-property" },
          value: "Stale local value",
          editable: true,
        } as ContentDatabaseItem["properties"][number],
      ],
      sourceOverlays: [
        {
          sourceId: "local",
          sourceName: "Local",
          sourceRowId: "row-1",
          values: { "local-property": "Overlay value" },
          fields: local.fields,
        },
      ],
    };

    expect(
      applyFederatedOverlayValues([overlaid], [local])[0].properties[0],
    ).toMatchObject({ value: "Overlay value", editable: false });
  });

  it("keeps mapped properties read-only without blanking a primary value", () => {
    const secondaryProperty = {
      definition: { id: "secondary-property" },
      value: "stale local value",
      editable: true,
    } as ContentDatabaseItem["properties"][number];
    const primaryProperty = {
      definition: { id: "primary-property" },
      value: "Primary source value",
      editable: true,
    } as ContentDatabaseItem["properties"][number];
    const sharedProperty = {
      definition: { id: "shared-property" },
      value: "Shared primary value",
      editable: true,
    } as ContentDatabaseItem["properties"][number];
    const unmatchedItem = {
      ...item("doc-unmatched"),
      properties: [secondaryProperty, primaryProperty, sharedProperty],
    };
    const primary = source({
      id: "primary",
      federation: federation("primary", "slug", "{slug}"),
      rows: [row("doc-unmatched", {})],
    });
    primary.fields = [
      {
        id: "primary-field",
        propertyId: "primary-property",
        propertyName: "Primary owner",
        localFieldKey: "primary-property",
        sourceFieldKey: "primary-owner",
        sourceFieldLabel: "Primary owner",
        sourceFieldType: "text",
        mappingType: "property",
        writeOwner: "source",
        readOnly: true,
        provenance: "test",
        freshness: "fresh",
        lastSyncedAt: null,
      },
      {
        id: "primary-shared-field",
        propertyId: "shared-property",
        propertyName: "Shared owner",
        localFieldKey: "shared-property",
        sourceFieldKey: "shared-owner",
        sourceFieldLabel: "Shared owner",
        sourceFieldType: "text",
        mappingType: "property",
        writeOwner: "local",
        readOnly: false,
        provenance: "test",
        freshness: "fresh",
        lastSyncedAt: null,
      },
    ];
    const secondary = source({
      id: "secondary",
      federation: federation("secondary", "slug", "{slug}"),
      rows: [],
    });
    secondary.fields = [
      {
        id: "managed-field",
        propertyId: "secondary-property",
        propertyName: "Source owner",
        localFieldKey: "secondary-property",
        sourceFieldKey: "owner",
        sourceFieldLabel: "Owner",
        sourceFieldType: "text",
        mappingType: "property",
        writeOwner: "source",
        readOnly: true,
        provenance: "test",
        freshness: "fresh",
        lastSyncedAt: null,
      },
      {
        id: "secondary-shared-field",
        propertyId: "shared-property",
        propertyName: "Shared owner",
        localFieldKey: "shared-property",
        sourceFieldKey: "shared-owner",
        sourceFieldLabel: "Shared owner",
        sourceFieldType: "text",
        mappingType: "property",
        writeOwner: "source",
        readOnly: true,
        provenance: "test",
        freshness: "fresh",
        lastSyncedAt: null,
      },
    ];

    const federated = federateSources({
      items: [unmatchedItem],
      sources: [primary, secondary],
    });
    expect(federated[0].sourceOverlays).toBeUndefined();
    expect(
      applyFederatedOverlayValues(federated, [primary, secondary])[0]
        .properties[0],
    ).toMatchObject({ value: null, editable: false });
    expect(
      applyFederatedOverlayValues(federated, [primary, secondary])[0]
        .properties[1],
    ).toMatchObject({ value: "Primary source value", editable: false });
    expect(
      applyFederatedOverlayValues(federated, [primary, secondary])[0]
        .properties[2],
    ).toMatchObject({ value: "Shared primary value", editable: false });
  });
});
