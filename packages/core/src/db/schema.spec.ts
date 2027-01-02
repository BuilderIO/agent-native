import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import { createDashboardStorageSchema } from "../dashboard-storage/schema.js";
import {
  defineAppSchema,
  isAppDbSchema,
  ownableColumns,
  table,
  text,
} from "./schema.js";

describe("defineAppSchema", () => {
  it("binds tables, enums, shares, and qualified refs to the app schema", () => {
    const appSchema = defineAppSchema("app_forms");
    expect(isAppDbSchema(appSchema)).toBe(true);
    expect(isAppDbSchema({})).toBe(false);
    expect(appSchema.schemaName).toBe("app_forms");
    expect(appSchema.ref("forms")).toBe('"app_forms"."forms"');

    const forms = appSchema.table("forms", {
      id: text("id").primaryKey(),
      ...ownableColumns(),
    });
    const formShares = appSchema.createSharesTable("form_shares");
    const statusEnum = appSchema.enum("form_status", ["draft", "published"]);

    expect(getTableConfig(forms).schema).toBe("app_forms");
    expect(getTableConfig(forms).name).toBe("forms");
    expect(getTableConfig(formShares).schema).toBe("app_forms");
    expect(getTableConfig(formShares).name).toBe("form_shares");
    expect(statusEnum.schema).toBe("app_forms");
  });

  it("rejects public and reserved schema names", () => {
    expect(() => defineAppSchema("public")).toThrow(/reserved/i);
    expect(() => defineAppSchema("pg_internal")).toThrow(/reserved/i);
    expect(() => defineAppSchema("drizzle")).toThrow(/reserved/i);
  });

  it("keeps createDashboardStorageSchema in public by default and binds when schema is passed", () => {
    const defaultDashboards = createDashboardStorageSchema();
    expect(getTableConfig(defaultDashboards.dashboards).schema).toBeUndefined();
    expect(
      getTableConfig(defaultDashboards.dashboardRevisions).schema,
    ).toBeUndefined();
    expect(
      getTableConfig(defaultDashboards.dashboardShares).schema,
    ).toBeUndefined();

    const appSchema = defineAppSchema("app_analytics");
    const scopedDashboards = createDashboardStorageSchema({
      schema: appSchema.schema,
    });
    expect(getTableConfig(scopedDashboards.dashboards).schema).toBe(
      "app_analytics",
    );
    expect(getTableConfig(scopedDashboards.dashboardRevisions).schema).toBe(
      "app_analytics",
    );
    expect(getTableConfig(scopedDashboards.dashboardShares).schema).toBe(
      "app_analytics",
    );

    const bareTable = table("legacy", { id: text("id").primaryKey() });
    expect(getTableConfig(bareTable).schema).toBeUndefined();
  });
});
