// App tables live here, defined with Drizzle's PostgreSQL builders inside this
// app's dedicated PostgreSQL schema (`appSchema`). Local dev runs them on
// PGlite and hosted deploys on Postgres.
//
// After editing this file, run `pnpm db:generate` and restart the dev server
// (see `drizzle/START_HERE.md`). Example table, private to its creator unless
// shared (see the `sharing` skill) — uncomment and adapt:
//
// import { sql } from "drizzle-orm";
// import { boolean, text } from "drizzle-orm/pg-core";
// import {
//   createSharesTable,
//   defineAppSchema,
//   ownableColumns,
// } from "@agent-native/core/db/schema";
//
// export const appSchema = defineAppSchema("app_starter");
//
// export const notes = appSchema.table("notes", {
//   id: text("id").primaryKey(),
//   title: text("title").notNull(),
//   body: text("body").notNull().default(""),
//   archived: boolean("archived").notNull().default(false),
//   createdAt: text("created_at").notNull().default(sql`now()`),
//   updatedAt: text("updated_at").notNull().default(sql`now()`),
//   ...ownableColumns(),
// });
//
// export const noteShares = createSharesTable("note_shares", {
//   schema: appSchema,
// });

import { defineAppSchema } from "@agent-native/core/db/schema";

export const appSchema = defineAppSchema("app_starter");
