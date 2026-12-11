// @vitest-environment happy-dom

import type { ContentDatabaseSummary, ContentDatabaseView } from "@shared/api";
import { describe, expect, it } from "vitest";

import { matchingLinkedCollections } from "../LinkedCollectionPicker";
import {
  databaseViewSelectionSearchParam,
  linkedDatabaseViewsSaveKey,
} from "./DatabaseView";
import { normalizeClientDatabaseViewConfig } from "./view-config";

describe("linked views", () => {
  it("keep each block's selected tab under its own URL key", () => {
    const pageKey = databaseViewSelectionSearchParam("db_1", "page");
    const inlineKey = databaseViewSelectionSearchParam("db_1", "inline");
    const builderKey = databaseViewSelectionSearchParam(
      "db_1",
      "inline",
      "linked-collection-builder",
    );
    const creativeKey = databaseViewSelectionSearchParam(
      "db_1",
      "inline",
      "linked-collection-creative",
    );
    expect(new Set([pageKey, inlineKey, builderKey, creativeKey]).size).toBe(4);
    expect(builderKey).toBe("databaseViewId:db_1:linked-collection-builder");
  });

  it("save only when a tab itself changes, not when another tab is picked", () => {
    const config = normalizeClientDatabaseViewConfig({
      activeViewId: "inbox",
      views: [
        { id: "inbox", name: "Inbox", type: "table" },
        { id: "done", name: "Done", type: "table" },
      ] as ContentDatabaseView[],
    });
    const picked = { ...config, activeViewId: "done" };
    expect(linkedDatabaseViewsSaveKey(picked)).toBe(
      linkedDatabaseViewsSaveKey(config),
    );
    const renamed = {
      ...config,
      views: config.views.map((view) =>
        view.id === "done" ? { ...view, name: "Shipped" } : view,
      ),
    };
    expect(linkedDatabaseViewsSaveKey(renamed)).not.toBe(
      linkedDatabaseViewsSaveKey(config),
    );
  });

  it("find collections to link by title", () => {
    const collections: ContentDatabaseSummary[] = [
      {
        databaseId: "db_1",
        documentId: "doc_1",
        spaceId: null,
        title: "Task Priorities",
        description: "",
      },
      {
        databaseId: "db_2",
        documentId: "doc_2",
        spaceId: null,
        title: "Reading list",
        description: "",
      },
    ];
    expect(matchingLinkedCollections(collections, "  ")).toEqual(collections);
    expect(
      matchingLinkedCollections(collections, "task").map(
        (collection) => collection.databaseId,
      ),
    ).toEqual(["db_1"]);
  });
});
