import { z } from "zod";

import {
  DEFAULT_DB_SCHEMA,
  isValidDbSchemaName,
} from "../shared/db-schema-name.js";

export const databaseConfig = z.object({
  schema: z
    .string()
    .trim()
    .min(1)
    .refine(isValidDbSchemaName, {
      message:
        "database.schema must be a lowercase PostgreSQL identifier (<= 63 chars) and not a reserved schema (pg_*, information_schema, drizzle, main).",
    })
    .default(DEFAULT_DB_SCHEMA)
    .meta({
      env: "AGENT_NATIVE_DB_SCHEMA",
      doc: "PostgreSQL schema that owns this app's domain tables and migration ledger. Defaults to 'public' for legacy apps.",
    }),
});

export type DatabaseConfig = z.output<typeof databaseConfig>;
