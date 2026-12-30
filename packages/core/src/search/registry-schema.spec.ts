import { getTableConfig, pgSchema, pgTable, text } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  resourceChangeTriggerNames,
  resourceChangeTriggerSql,
} from "../resource-changes/store.js";
import { searchableResourceSource } from "./registry.js";

describe("schema-aware resource-change and search sources", () => {
  it("keeps public trigger names unchanged and distinguishes dedicated app schemas", () => {
    const publicSource = {
      app: "crm",
      resourceType: "deal",
      table: "deals",
      idColumn: "id",
    };
    const appSchemaSource = { ...publicSource, schema: "app_crm" };

    expect(resourceChangeTriggerNames(appSchemaSource).function).not.toBe(
      resourceChangeTriggerNames(publicSource).function,
    );
    expect(resourceChangeTriggerSql(appSchemaSource).join("\n")).toContain(
      'ON "app_crm"."deals"',
    );
    expect(resourceChangeTriggerSql(publicSource).join("\n")).toContain(
      'ON "deals"',
    );
  });

  it("preserves Drizzle pgSchema name in searchableResourceSource", () => {
    const appSchema = pgSchema("app_crm");
    const deals = appSchema.table("deals", { id: text("id").primaryKey() });
    const legacy = pgTable("legacy", { id: text("id").primaryKey() });

    expect(getTableConfig(deals).schema).toBe("app_crm");
    expect(
      searchableResourceSource({
        app: "crm",
        type: "deal",
        table: deals,
        idColumn: deals.id,
        version: 1,
        index: () => null,
      }),
    ).toMatchObject({ table: "deals", schema: "app_crm" });
    expect(
      searchableResourceSource({
        app: "crm",
        type: "legacy",
        table: legacy,
        idColumn: legacy.id,
        version: 1,
        index: () => null,
      }).schema,
    ).toBeUndefined();
  });
});
