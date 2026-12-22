import type {
  ContentDatabaseItem,
  ContentDatabaseView,
  DocumentProperty,
} from "@shared/api";
import { describe, expect, it } from "vitest";

import {
  databaseSubItemsParentProperty,
  nestDatabaseRows,
  setDatabaseViewSubItemsOpen,
} from "./sub-items";
import {
  duplicateDatabaseView,
  normalizeClientDatabaseViewConfig,
} from "./view-config";

const PARENT = "parent";

function parentColumn(parent = true): DocumentProperty {
  return {
    definition: {
      id: PARENT,
      name: "Parent",
      type: "relation",
      options: {
        relation: { databaseId: "tasks", ...(parent ? { parent } : {}) },
      },
    },
    value: null,
  } as unknown as DocumentProperty;
}

function row(id: string, parentId?: string): ContentDatabaseItem {
  return {
    id: `item-${id}`,
    document: { id, title: id },
    properties: [
      {
        ...parentColumn(),
        value: parentId ? [parentId] : null,
      },
    ],
  } as unknown as ContentDatabaseItem;
}

function shape(nested: ReturnType<typeof nestDatabaseRows>) {
  return nested.items.map((item) => {
    const nesting = nested.rows.get(item.id);
    return `${"  ".repeat(nesting?.depth ?? 0)}${item.document.id}${
      nesting?.context ? " (context)" : ""
    }${nesting?.subItemCount ? ` [${nesting.subItemCount}${nesting.open ? " open" : " closed"}]` : ""}`;
  });
}

const launch = row("launch");
const design = row("design", "launch");
const sketches = row("sketches", "design");
const copy = row("copy", "launch");
const budget = row("budget");
const all = [launch, design, sketches, copy, budget];

describe("nestDatabaseRows", () => {
  it("puts each row under its parent, in the view's order within each level", () => {
    const nested = nestDatabaseRows({
      matched: all,
      ordered: [budget, copy, sketches, design, launch],
      parentPropertyId: PARENT,
      collapsedIds: [],
    });
    expect(shape(nested)).toEqual([
      "budget",
      "launch [2 open]",
      "  copy",
      "  design [1 open]",
      "    sketches",
    ]);
  });

  it("hides the sub-items of a closed row", () => {
    const nested = nestDatabaseRows({
      matched: all,
      ordered: all,
      parentPropertyId: PARENT,
      collapsedIds: ["design"],
    });
    expect(shape(nested)).toEqual([
      "launch [2 open]",
      "  design [1 closed]",
      "  copy",
      "budget",
    ]);
  });

  it("shows a matching sub-item under its parents, greyed and open", () => {
    const nested = nestDatabaseRows({
      matched: [sketches],
      ordered: all,
      parentPropertyId: PARENT,
      collapsedIds: ["launch", "design"],
    });
    expect(shape(nested)).toEqual([
      "launch (context) [1 open]",
      "  design (context) [1 open]",
      "    sketches",
    ]);
  });

  it("lifts a row to the top when its parent isn't in the collection", () => {
    const nested = nestDatabaseRows({
      matched: [design, sketches],
      ordered: [design, sketches],
      parentPropertyId: PARENT,
      collapsedIds: [],
    });
    expect(shape(nested)).toEqual(["design [1 open]", "  sketches"]);
  });

  it("nests a row whose parent is in Trash under that parent's nearest live ancestor", () => {
    const lifted = row("sketches", "design");
    const parentProperty = lifted.properties.find(
      (property) => property.definition.id === PARENT,
    );
    if (!parentProperty) throw new Error("Expected the Parent column");
    parentProperty.subItemParentInTrash = {
      parentId: "design",
      nearestAncestorId: "launch",
    };
    const nested = nestDatabaseRows({
      matched: [launch, lifted, copy],
      ordered: [launch, lifted, copy],
      parentPropertyId: PARENT,
      collapsedIds: [],
    });
    expect(shape(nested)).toEqual(["launch [2 open]", "  sketches", "  copy"]);

    parentProperty.value = ["copy"];
    const moved = nestDatabaseRows({
      matched: [launch, lifted, copy],
      ordered: [launch, lifted, copy],
      parentPropertyId: PARENT,
      collapsedIds: [],
    });
    expect(shape(moved)).toEqual([
      "launch [1 open]",
      "  copy [1 open]",
      "    sketches",
    ]);
  });

  it("still shows every row when stored parents form a loop", () => {
    const first = row("first", "second");
    const second = row("second", "first");
    const self = row("self", "self");
    const nested = nestDatabaseRows({
      matched: [first, second, self],
      ordered: [first, second, self],
      parentPropertyId: PARENT,
      collapsedIds: [],
    });
    expect(nested.items.map((item) => item.document.id).sort()).toEqual([
      "first",
      "second",
      "self",
    ]);
  });
});

describe("setDatabaseViewSubItemsOpen", () => {
  const view = {
    id: "table",
    name: "Table",
    type: "table",
  } as ContentDatabaseView;

  it("remembers closed rows, and saves an empty list once every row is open again", () => {
    const closed = setDatabaseViewSubItemsOpen(view, "launch", false);
    expect(closed.collapsedSubItemIds).toEqual(["launch"]);
    const reopened = setDatabaseViewSubItemsOpen(closed, "launch", true);
    expect(reopened).toEqual({ ...view, collapsedSubItemIds: [] });
  });
});

describe("databaseSubItemsParentProperty", () => {
  it("finds only the column marked as Parent", () => {
    const plain = {
      ...parentColumn(false),
      definition: { ...parentColumn(false).definition, id: "related" },
    } as DocumentProperty;
    expect(databaseSubItemsParentProperty([plain])).toBeNull();
    expect(
      databaseSubItemsParentProperty([plain, parentColumn()])?.definition.id,
    ).toBe(PARENT);
  });
});

describe("saved sub-item view settings", () => {
  it("survive normalizing and duplicating a view", () => {
    const config = normalizeClientDatabaseViewConfig({
      activeViewId: "table",
      views: [
        {
          id: "table",
          name: "Table",
          type: "table",
          nestSubItems: true,
          collapsedSubItemIds: ["launch", "", "launch", 7],
        },
        { id: "plain", name: "Plain", type: "list", nestSubItems: "yes" },
        {
          id: "off",
          name: "Off",
          type: "table",
          nestSubItems: false,
          collapsedSubItemIds: [],
        },
      ],
    } as never);
    const [table, plain, off] = ["table", "plain", "off"].map((id) =>
      config.views.find((view) => view.id === id),
    );
    if (!table || !plain || !off) throw new Error("Expected three views");
    expect(table.nestSubItems).toBe(true);
    expect(table.collapsedSubItemIds).toEqual(["launch"]);
    expect("nestSubItems" in plain).toBe(false);
    expect(off.nestSubItems).toBe(false);
    expect(off.collapsedSubItemIds).toEqual([]);

    const copied = duplicateDatabaseView(config, "table");
    const copy = copied.views.find((view) => view.id === copied.activeViewId);
    expect(copy?.nestSubItems).toBe(true);
    expect(copy?.collapsedSubItemIds).toEqual(["launch"]);
  });
});
