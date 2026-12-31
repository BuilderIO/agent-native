import { describe, expect, it } from "vitest";

import {
  DEFAULT_DB_SCHEMA,
  isValidAppDbSchemaName,
  quoteQualifiedTable,
} from "./schema-name.js";

describe("db/schema-name re-export", () => {
  it("re-exports shared db-schema-name helpers", () => {
    expect(DEFAULT_DB_SCHEMA).toBe("public");
    expect(isValidAppDbSchemaName("app_crm")).toBe(true);
    expect(quoteQualifiedTable("app_crm", "deals")).toBe('"app_crm"."deals"');
  });
});
