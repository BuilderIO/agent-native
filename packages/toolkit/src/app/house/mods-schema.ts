import {
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const mods = pgTable(
  "mods",
  {
    id: uuid("id").primaryKey(),
    app: text("app").notNull(),
    workspaceId: text("workspace_id").notNull(),
    authorEmail: text("author_email").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    visibility: text("visibility", { enum: ["private", "store"] })
      .notNull()
      .default("private"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("mods_owner_idx").on(table.app, table.workspaceId, table.authorEmail),
    index("mods_store_idx").on(table.app, table.visibility, table.createdAt),
  ],
);

export const modVersions = pgTable(
  "mod_versions",
  {
    id: uuid("id").primaryKey(),
    modId: uuid("mod_id")
      .notNull()
      .references(() => mods.id),
    build: text("build").notNull(),
    slot: text("slot").notNull(),
    intent: text("intent").notNull(),
    manifest: jsonb("manifest").notNull(),
    contentHash: text("content_hash").notNull(),
    status: text("status").notNull().default("draft"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("mod_versions_mod_idx").on(table.modId, table.createdAt)],
);

export const modVerifications = pgTable("mod_verifications", {
  versionId: uuid("version_id")
    .primaryKey()
    .references(() => modVersions.id),
  build: text("build").notNull(),
  attemptId: uuid("attempt_id").notNull(),
  startedAt: timestamp("started_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
  automatic: text("automatic", {
    enum: ["pending", "pass", "reject", "unavailable"],
  }).notNull(),
  reviewerEmail: text("reviewer_email"),
  reasons: jsonb("reasons").$type<string[]>().notNull().default([]),
});

export const modInstalls = pgTable(
  "mod_installs",
  {
    workspaceId: text("workspace_id").notNull(),
    installerEmail: text("installer_email").notNull(),
    modId: uuid("mod_id")
      .notNull()
      .references(() => mods.id),
    versionId: uuid("version_id")
      .notNull()
      .references(() => modVersions.id),
    position: integer("position").notNull(),
    records: jsonb("records")
      .$type<Record<string, true>>()
      .notNull()
      .default({}),
    removedAt: timestamp("removed_at", { withTimezone: true }),
  },
  (table) => [
    primaryKey({
      columns: [table.workspaceId, table.installerEmail, table.modId],
    }),
    index("mod_installs_mod_idx").on(table.modId),
  ],
);

export const modInstallEvents = pgTable(
  "mod_install_events",
  {
    id: uuid("id").primaryKey(),
    workspaceId: text("workspace_id").notNull(),
    installerEmail: text("installer_email").notNull(),
    modId: uuid("mod_id")
      .notNull()
      .references(() => mods.id),
    versionId: uuid("version_id")
      .notNull()
      .references(() => modVersions.id),
    kind: text("kind", {
      enum: ["install", "remove", "move", "restore", "delete-data"],
    }).notNull(),
    position: integer("position").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("mod_install_events_viewer_idx").on(
      table.workspaceId,
      table.installerEmail,
      table.modId,
      table.createdAt,
    ),
  ],
);
