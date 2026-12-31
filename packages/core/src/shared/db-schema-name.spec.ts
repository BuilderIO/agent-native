import { describe, expect, it } from "vitest";

import { DEFAULT_DB_SCHEMA as DB_BARREL_DEFAULT_SCHEMA } from "../db/schema-name.js";
import {
  assertValidAppDbSchemaName,
  assertValidDbSchemaName,
  DEFAULT_DB_SCHEMA,
  defaultAppDbSchemaName,
  isDedicatedAppDbSchema,
  isValidAppDbSchemaName,
  isValidDbSchemaName,
  quoteQualifiedTable,
} from "./db-schema-name.js";

describe("schema-name", () => {
  it("validates database schema names including public", () => {
    expect(DEFAULT_DB_SCHEMA).toBe("public");
    expect(DB_BARREL_DEFAULT_SCHEMA).toBe(DEFAULT_DB_SCHEMA);
    expect(isValidDbSchemaName("public")).toBe(true);
    expect(isValidDbSchemaName("app_forms")).toBe(true);
    expect(isValidDbSchemaName("a")).toBe(true);
    expect(isValidDbSchemaName("a" + "b".repeat(62))).toBe(true);
    expect(isValidDbSchemaName("a" + "b".repeat(63))).toBe(false);
    expect(isValidDbSchemaName("App_Forms")).toBe(false);
    expect(isValidDbSchemaName("1app")).toBe(false);
    expect(isValidDbSchemaName("_app")).toBe(false);
    expect(isValidDbSchemaName("app-forms")).toBe(false);
    expect(isValidDbSchemaName("app.forms")).toBe(false);
    expect(isValidDbSchemaName("")).toBe(false);
  });

  it("rejects reserved schemas", () => {
    for (const reserved of [
      "pg_catalog",
      "pg_temp",
      "pg_toast",
      "information_schema",
      "drizzle",
      "main",
    ]) {
      expect(isValidDbSchemaName(reserved)).toBe(false);
      expect(isValidAppDbSchemaName(reserved)).toBe(false);
      expect(() => assertValidDbSchemaName(reserved)).toThrow(/reserved/i);
    }
    expect(isValidAppDbSchemaName("public")).toBe(false);
    expect(() => assertValidAppDbSchemaName("public")).toThrow(/reserved/i);
    expect(isDedicatedAppDbSchema("public")).toBe(false);
    expect(isDedicatedAppDbSchema("app_forms")).toBe(true);
    expect(assertValidAppDbSchemaName("  app_forms  ")).toBe("app_forms");
  });

  it("quotes valid schema-qualified table names and rejects unsafe input", () => {
    expect(quoteQualifiedTable("app_forms", "forms")).toBe(
      '"app_forms"."forms"',
    );
    expect(quoteQualifiedTable("public", "settings")).toBe(
      '"public"."settings"',
    );
    expect(() => quoteQualifiedTable("pg_catalog", "pg_class")).toThrow();
    expect(() => quoteQualifiedTable("app_forms", "forms; DROP")).toThrow();
    expect(() => quoteQualifiedTable("app_forms", "a.b")).toThrow();
    expect(() => quoteQualifiedTable("app_forms", "t".repeat(64))).toThrow();
  });

  it("derives valid app schema names from app slugs", () => {
    expect(defaultAppDbSchemaName("forms")).toBe("app_forms");
    expect(defaultAppDbSchemaName("my-crm-app")).toBe("app_my_crm_app");
    expect(defaultAppDbSchemaName("app_analytics")).toBe("app_analytics");
    expect(defaultAppDbSchemaName("CRM  2026!!")).toBe("app_crm_2026");
    expect(defaultAppDbSchemaName("a".repeat(80)).length).toBeLessThanOrEqual(
      63,
    );
    const prefix = "customer_management_".repeat(3);
    const first = defaultAppDbSchemaName(`${prefix}alpha`);
    const second = defaultAppDbSchemaName(`${prefix}beta`);
    expect(first.length).toBeLessThanOrEqual(63);
    expect(second.length).toBeLessThanOrEqual(63);
    expect(first).not.toBe(second);
    expect(() => defaultAppDbSchemaName("---")).toThrow();
  });
});
