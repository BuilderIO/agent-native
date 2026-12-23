import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runWithRequestContext } from "@agent-native/core/server";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as Y from "yjs";

import { materializeLiveBody } from "../../shared/live-body.js";
import { canonicalizeNfm } from "../../shared/nfm.js";

vi.mock("@agent-native/creative-context/server", async (importOriginal) => ({
  ...(await importOriginal<
    typeof import("@agent-native/creative-context/server")
  >()),
  getGenerationCreativeContext: vi.fn(async () => null),
}));

const TEST_DB_PATH = join(
  tmpdir(),
  `content-unwritten-page-seed-${process.pid}-${Date.now()}.pglite`,
);

type DbModule = typeof import("../db/index.js");

let getDb: DbModule["getDb"];
let schema: DbModule["schema"];
let collab: typeof import("@agent-native/core/collab");
let seeding: typeof import("./unwritten-page-seed.js");

const ownerEmail = "unwritten-seed-owner@example.com";
const body = "# Plan\n\nWrite the fix.\n\n- Time it on a phone";
let sequence = 0;

beforeAll(async () => {
  process.env.DATABASE_URL = `pglite:${TEST_DB_PATH}`;
  const dbModule = await import("../db/index.js");
  getDb = dbModule.getDb;
  schema = dbModule.schema;
  await (await import("../plugins/db.js")).default(undefined as never);
  collab = await import("@agent-native/core/collab");
  seeding = await import("./unwritten-page-seed.js");
}, 120_000);

afterAll(() => {
  rmSync(TEST_DB_PATH, { force: true, recursive: true });
});

async function insertPage(
  content: string,
  extra: Partial<typeof schema.documents.$inferInsert> = {},
): Promise<string> {
  sequence += 1;
  const id = `unwritten-${sequence}`;
  await getDb()
    .insert(schema.documents)
    .values({ id, title: "Agent-written row", content, ownerEmail, ...extra });
  return id;
}

async function addRowAwaitingBody(id: string): Promise<void> {
  const databaseId = `database-${id}`;
  await getDb()
    .insert(schema.contentDatabases)
    .values({ id: databaseId, ownerEmail, documentId: `database-page-${id}` });
  await getDb()
    .insert(schema.contentDatabaseItems)
    .values({
      id: `item-${id}`,
      ownerEmail,
      databaseId,
      documentId: id,
      bodyHydrationStatus: "pending",
    });
}

async function seed(id: string): Promise<boolean> {
  return await runWithRequestContext({ userEmail: ownerEmail }, () =>
    seeding.seedUnwrittenPage(id),
  );
}

async function liveBody(id: string): Promise<string | null> {
  const doc = new Y.Doc();
  try {
    Y.applyUpdate(doc, await collab.getState(id));
    const live = materializeLiveBody(doc);
    return live.kind === "body" ? live.markdown : null;
  } finally {
    doc.destroy();
  }
}

describe("seedUnwrittenPage", () => {
  it("builds a page's live copy from its stored body, once", async () => {
    const id = await insertPage(body);

    expect(await seed(id)).toBe(true);
    const seeded = await collab.getState(id);
    expect(await liveBody(id)).toBe(canonicalizeNfm(body));

    expect(await seed(id)).toBe(true);
    expect(await collab.getState(id)).toEqual(seeded);
  });

  it.each([
    ["a trashed page", { trashedAt: "2026-12-01T00:00:00.000Z" }],
    ["a page following a GitHub file", { sourceMode: "github" }],
    ["a page following a local file", { sourceMode: "local-files" }],
  ])("leaves %s for the editor", async (_label, extra) => {
    const id = await insertPage(body, extra);

    expect(await seed(id)).toBe(false);
    expect(await collab.hasCollabState(id)).toBe(false);
  });

  it("leaves a page with nothing in its body", async () => {
    const id = await insertPage("");

    expect(await seed(id)).toBe(false);
    expect(await collab.hasCollabState(id)).toBe(false);
  });

  it("waits for a collection row's body to arrive from its source", async () => {
    const id = await insertPage(body);
    await addRowAwaitingBody(id);

    expect(await seed(id)).toBe(false);
    expect(await collab.hasCollabState(id)).toBe(false);

    await getDb()
      .update(schema.contentDatabaseItems)
      .set({ bodyHydrationStatus: "hydrated" })
      .where(eq(schema.contentDatabaseItems.documentId, id));
    expect(await seed(id)).toBe(true);
    expect(await liveBody(id)).toBe(canonicalizeNfm(body));
  });

  it("leaves a page that isn't there", async () => {
    expect(await seed("unwritten-missing")).toBe(false);
  });
});
