import { afterEach, describe, expect, it, vi } from "vitest";

import { databaseConfig } from "./database.js";
import {
  defineAppConfig,
  getAppConfig,
  getConfiguredAppDbSchema,
  resetAppConfigForTests,
} from "./index.js";

afterEach(() => {
  vi.unstubAllEnvs();
  resetAppConfigForTests();
});

describe("database app config", () => {
  it("defaults database.schema to public", () => {
    expect(databaseConfig.parse({}).schema).toBe("public");
    expect(getAppConfig().database.schema).toBe("public");
    expect(getConfiguredAppDbSchema()).toBe("public");
  });

  it("accepts defineAppConfig({ database: { schema } })", () => {
    defineAppConfig({ database: { schema: "app_forms" } });
    expect(getAppConfig().database.schema).toBe("app_forms");
    expect(getConfiguredAppDbSchema()).toBe("app_forms");
  });

  it("reads AGENT_NATIVE_DB_SCHEMA from the environment layer", () => {
    vi.stubEnv("AGENT_NATIVE_DB_SCHEMA", "app_crm");
    expect(getAppConfig().database.schema).toBe("app_crm");
  });

  it("rejects invalid or reserved schema names", () => {
    expect(() => databaseConfig.parse({ schema: "pg_catalog" })).toThrow();
    expect(() => databaseConfig.parse({ schema: "drizzle" })).toThrow();
    expect(() =>
      databaseConfig.parse({ schema: "information_schema" }),
    ).toThrow();
    expect(() => databaseConfig.parse({ schema: "App_Forms" })).toThrow();
    expect(() =>
      defineAppConfig({ database: { schema: "app-forms" } }),
    ).toThrow();
  });
});
