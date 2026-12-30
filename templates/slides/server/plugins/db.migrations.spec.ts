import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { DeckVersionChatContext } from "../lib/deck-versions";

const originalDatabaseUrl = process.env.DATABASE_URL;
let tempDir: string | null = null;

describe("Slides migrations", () => {
  beforeEach(async () => {
    tempDir = await mkdtemp(path.join(os.tmpdir(), "slides-migrations-"));
    process.env.DATABASE_URL = `pglite:${path.join(tempDir, "slides")}`;
    vi.resetModules();
  });

  afterEach(async () => {
    const { closeDbExec } = await import("@agent-native/core/db");
    await closeDbExec();
    vi.resetModules();

    if (originalDatabaseUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = originalDatabaseUrl;

    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it("reconciles legacy duplicate user shares before creating the unique index", async () => {
    const [{ getDbExec }, { runSlidesMigrations }] = await Promise.all([
      import("@agent-native/core/db"),
      import("./db"),
    ]);
    const exec = getDbExec();

    await exec.execute(`
      CREATE TABLE decks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        data TEXT NOT NULL,
        updated_at TEXT
      )
    `);
    await exec.execute(`
      CREATE TABLE deck_shares (
        id TEXT PRIMARY KEY,
        resource_id TEXT NOT NULL,
        principal_type TEXT NOT NULL,
        principal_id TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'viewer',
        created_by TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await exec.execute(`
      CREATE TABLE deck_versions (
        id TEXT PRIMARY KEY,
        owner_email TEXT NOT NULL DEFAULT 'local@localhost',
        deck_id TEXT NOT NULL,
        title TEXT NOT NULL,
        data TEXT NOT NULL,
        change_label TEXT,
        created_at TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await exec.execute(`
      CREATE TABLE uploaded_assets (
        id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        url TEXT NOT NULL,
        type TEXT NOT NULL,
        size INTEGER NOT NULL,
        provider TEXT,
        owner_email TEXT NOT NULL,
        created_at TIMESTAMP NOT NULL DEFAULT now()
      )
    `);
    await exec.execute(
      "CREATE TABLE slides_migrations (version BIGINT PRIMARY KEY)",
    );
    await exec.execute(
      "CREATE TABLE slides_migrations_named (name TEXT PRIMARY KEY, version BIGINT, applied_at TIMESTAMP NOT NULL DEFAULT now())",
    );
    for (let version = 1; version <= 23; version++) {
      await exec.execute({
        sql: "INSERT INTO slides_migrations (version) VALUES (?)",
        args: [version],
      });
    }
    for (const [name, version] of [
      ["slides-uploaded-assets-table", 20],
      ["slides-share-design-system-snapshot", 21],
      ["slides-deck-access-requests", 22],
      ["slides-deck-access-request-rate-limits", 23],
    ] as const) {
      await exec.execute({
        sql: "INSERT INTO slides_migrations_named (name, version) VALUES (?, ?)",
        args: [name, version],
      });
    }

    const legacyRows = [
      ["share-viewer", "deck-1", "User@Example.com", "viewer", "2026-01-01"],
      ["share-editor", "deck-1", "user@example.com", "editor", "2026-01-02"],
      ["share-admin", "deck-1", "USER@EXAMPLE.COM", "admin", "2026-01-03"],
      [
        "share-other-deck",
        "deck-2",
        "USER@example.com",
        "viewer",
        "2026-01-04",
      ],
      ["share-group-a", "deck-1", "User@Example.com", "viewer", "2026-01-05"],
    ] as const;
    for (const [id, resourceId, principalId, role, createdAt] of legacyRows) {
      await exec.execute({
        sql: `INSERT INTO deck_shares
          (id, resource_id, principal_type, principal_id, role, created_by, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          id,
          resourceId,
          id.startsWith("share-group") ? "group" : "user",
          principalId,
          role,
          "owner@example.com",
          createdAt,
        ],
      });
    }

    await runSlidesMigrations({});

    const { rows: commentColumns } = await exec.execute(
      `SELECT column_name AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'slide_comments'`,
    );
    expect(commentColumns).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: "anchor" })]),
    );

    const { rows: uploadedAssetColumns } = await exec.execute(
      `SELECT column_name AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'uploaded_assets'`,
    );
    expect(uploadedAssetColumns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "provider_object_id" }),
        expect.objectContaining({ name: "upload_session_id" }),
        expect.objectContaining({ name: "org_id" }),
      ]),
    );

    const { rows: uploadSessionIndexes } = await exec.execute(
      `SELECT indexname AS name
       FROM pg_indexes
       WHERE schemaname = 'public'
         AND indexname = 'uploaded_assets_owner_upload_session_uidx'`,
    );
    expect(uploadSessionIndexes).toEqual([
      { name: "uploaded_assets_owner_upload_session_uidx" },
    ]);

    const { rows } = await exec.execute(
      `SELECT id, resource_id, principal_type, principal_id, role
       FROM deck_shares
       ORDER BY id`,
    );
    expect(rows).toEqual([
      {
        id: "share-admin",
        resource_id: "deck-1",
        principal_type: "user",
        principal_id: "user@example.com",
        role: "admin",
      },
      {
        id: "share-group-a",
        resource_id: "deck-1",
        principal_type: "group",
        principal_id: "User@Example.com",
        role: "viewer",
      },
      {
        id: "share-other-deck",
        resource_id: "deck-2",
        principal_type: "user",
        principal_id: "user@example.com",
        role: "viewer",
      },
    ]);

    const { rows: indexRows } = await exec.execute(
      `SELECT indexname AS name
       FROM pg_indexes
       WHERE schemaname = 'public'
         AND indexname = 'deck_shares_resource_user_principal_uidx'`,
    );
    expect(indexRows).toEqual([
      { name: "deck_shares_resource_user_principal_uidx" },
    ]);

    const { rows: versionColumns } = await exec.execute(
      `SELECT column_name AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'deck_versions'`,
    );
    expect(versionColumns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "change_group" }),
      ]),
    );

    const { rows: deckColumns } = await exec.execute(
      `SELECT column_name AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'decks'`,
    );
    expect(deckColumns).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ name: "last_write_client_id" }),
        expect.objectContaining({ name: "last_write_client_sequence" }),
        expect.objectContaining({ name: "last_write_revision" }),
      ]),
    );
    const { rows: versionIndexes } = await exec.execute(
      `SELECT indexname AS name
       FROM pg_indexes
       WHERE schemaname = 'public'
         AND indexname = 'deck_versions_deck_owner_change_group_uidx'`,
    );
    expect(versionIndexes).toEqual([
      { name: "deck_versions_deck_owner_change_group_uidx" },
    ]);

    const { rows: commentIndexes } = await exec.execute(
      `SELECT indexname AS name
       FROM pg_indexes
       WHERE schemaname = 'public'
         AND indexname IN (
           'slide_comments_deck_created_idx',
           'slide_comments_deck_slide_created_idx'
         )
       ORDER BY indexname`,
    );
    expect(commentIndexes).toEqual([
      { name: "slide_comments_deck_created_idx" },
      { name: "slide_comments_deck_slide_created_idx" },
    ]);

    await expect(
      exec.execute({
        sql: `INSERT INTO deck_shares
          (id, resource_id, principal_type, principal_id, role, created_by)
          VALUES (?, ?, ?, ?, ?, ?)`,
        args: [
          "share-duplicate",
          "deck-1",
          "user",
          "uSeR@example.com",
          "viewer",
          "owner@example.com",
        ],
      }),
    ).rejects.toThrow(/unique/i);
  }, 120_000);

  it("keeps the completed turn as the chat restore target alongside its recovery copy", async () => {
    const { runWithRequestContext } = await import("@agent-native/core/server");
    const { runSlidesMigrations } = await import("./db");
    await runSlidesMigrations({});
    const { getDb, schema } = await import("../db/index");
    const { createDeckVersionSnapshot } = await import("../lib/deck-versions");
    const { default: listVersions } =
      await import("../../actions/list-deck-versions");
    const ownerEmail = "owner@example.test";
    const deck = {
      id: "deck",
      ownerEmail,
      title: "Deck",
      data: JSON.stringify({ slides: [] }),
    };
    await getDb().insert(schema.decks).values(deck);
    const turn = { threadId: "chat", runId: "run", turnId: "turn" };
    const legacy = { threadId: "chat", runId: "legacy" };
    const autosave = (
      source: typeof deck,
      chatContext: DeckVersionChatContext,
    ) =>
      createDeckVersionSnapshot(source, {
        force: true,
        label: "Chat autosave",
        chatContext,
      });
    // A new turn often starts with the same content as the last completed one.
    await autosave(deck, legacy);
    await createDeckVersionSnapshot(deck, {
      force: true,
      label: "Before adding slide",
      chatContext: turn,
    });
    const result = {
      ...deck,
      data: JSON.stringify({
        slides: [{ id: "original", content: "<p>Original</p>" }],
      }),
    };
    await createDeckVersionSnapshot(result, {
      force: true,
      label: "Before adding slide",
      chatContext: turn,
    });
    const end = { ...turn, phase: "end" } as const;
    await autosave(result, end);

    // A continuation has its own result. Retrying the earlier save must
    // leave both completed snapshots intact.
    const continuation = { ...end, runId: "continued" };
    await autosave({ ...result, title: "Complete" }, continuation);
    await autosave(deck, end);

    const { versions } = await runWithRequestContext(
      { userEmail: ownerEmail },
      () =>
        listVersions.run({
          deckId: deck.id,
          limit: 100,
          threadId: turn.threadId,
        }),
    );
    expect(versions).toHaveLength(4);
    expect(versions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ chatContext: legacy, editable: true }),
        expect.objectContaining({
          chatContext: turn,
          slideCount: 0,
          editable: false,
        }),
        expect.objectContaining({
          chatContext: end,
          slideCount: 1,
          editable: true,
        }),
        expect.objectContaining({
          chatContext: continuation,
          title: "Complete",
          slideCount: 1,
          editable: true,
        }),
      ]),
    );
  }, 120_000);
});
