import { sql } from "drizzle-orm";
import {
  alias,
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  pgSchema,
  pgTable,
  text,
  uniqueIndex,
  type PgSchema,
} from "drizzle-orm/pg-core";

import { createSharesTable } from "../sharing/schema.js";
import {
  assertValidAppDbSchemaName,
  quoteQualifiedTable,
} from "./schema-name.js";

export {
  alias,
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  pgSchema,
  pgTable as table,
  text,
  uniqueIndex,
  type PgSchema,
};
export { doublePrecision as real };

const APP_DB_SCHEMA_BRAND = Symbol.for("@agent-native/core/app-db-schema");

export interface AppDbSchema {
  readonly [APP_DB_SCHEMA_BRAND]: true;
  readonly schemaName: string;
  readonly schema: PgSchema;
  readonly table: PgSchema["table"];
  readonly enum: PgSchema["enum"];
  createSharesTable(tableName: string): ReturnType<typeof createSharesTable>;
  ref(tableName: string): string;
}

export function defineAppSchema(schemaName: string): AppDbSchema {
  const validName = assertValidAppDbSchemaName(schemaName);
  const schema = pgSchema(validName);
  return {
    [APP_DB_SCHEMA_BRAND]: true,
    schemaName: validName,
    schema,
    table: schema.table.bind(schema),
    enum: schema.enum.bind(schema),
    createSharesTable: (tableName: string) =>
      createSharesTable(tableName, { schema }),
    ref: (tableName: string) => quoteQualifiedTable(validName, tableName),
  };
}

export function isAppDbSchema(value: unknown): value is AppDbSchema {
  return (
    typeof value === "object" &&
    value !== null &&
    (value as Record<symbol, unknown>)[APP_DB_SCHEMA_BRAND] === true
  );
}

export {
  assertValidAppDbSchemaName,
  assertValidDbSchemaName,
  DEFAULT_DB_SCHEMA,
  defaultAppDbSchemaName,
  isDedicatedAppDbSchema,
  isValidAppDbSchemaName,
  isValidDbSchemaName,
  quoteQualifiedTable,
  RESERVED_APP_DB_SCHEMAS,
} from "./schema-name.js";

export function now() {
  return sql`now()`;
}

export { and, desc, eq, inArray, isNull, or, sql } from "drizzle-orm";

export {
  ownableColumns,
  createSharesTable,
  type Visibility,
  type ShareRole,
  type PrincipalType,
} from "../sharing/schema.js";
