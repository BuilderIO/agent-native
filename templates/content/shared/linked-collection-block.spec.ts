import { describe, expect, it } from "vitest";

import type { ContentDatabaseView } from "./api";
import { linkedCollectionBlockRaw } from "./linked-collection-block";
import { docToNfm, nfmToDoc } from "./nfm";
import { parseRegistryBlockData } from "./nfm-registry";

const builderTab: ContentDatabaseView = {
  id: "builder-inbox",
  name: "Inbox",
  type: "table",
  sorts: [{ key: "rank", label: "Rank", direction: "asc" }],
  filters: [
    { key: "domain", label: "Domain", operator: "equals", value: "Builder" },
  ],
  columnWidths: { name: 320 },
  hiddenPropertyIds: ["notes"],
};

describe("linked collection block", () => {
  it("stores only the collection's ids until its tabs change", async () => {
    const raw = linkedCollectionBlockRaw("linked-collection-1", {
      databaseId: "db_1",
      databaseDocumentId: "doc_1",
    });
    expect(raw).toMatch(/^<LinkedCollection /);
    expect(raw).not.toMatch(/views|activeViewId/);
    await expect(parseRegistryBlockData(raw)).resolves.toMatchObject({
      type: "linked-collection",
      data: { databaseId: "db_1", databaseDocumentId: "doc_1" },
    });
  });

  it("keeps its own tabs and opening tab through a page save", async () => {
    const raw = linkedCollectionBlockRaw("linked-collection-1", {
      databaseId: "db_1",
      databaseDocumentId: "doc_1",
      activeViewId: builderTab.id,
      views: [builderTab],
    });
    await expect(parseRegistryBlockData(raw)).resolves.toMatchObject({
      type: "linked-collection",
      data: {
        databaseId: "db_1",
        databaseDocumentId: "doc_1",
        activeViewId: builderTab.id,
        views: [builderTab],
      },
    });

    const doc = nfmToDoc(`## Builder\n\n${raw}\n\nAfter`);
    expect(
      doc.content.find((node) => node.type === "registryBlock")?.attrs
        ?.blockType,
    ).toBe("linked-collection");
    const saved = docToNfm(doc);
    expect(saved).toContain(raw);
    expect(docToNfm(nfmToDoc(saved))).toBe(saved);
  });
});
