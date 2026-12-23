import { drizzle } from "drizzle-orm/pglite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestPglite } from "../a2a/test-pglite.js";
import { table, text, ownableColumns } from "../db/schema.js";
import { registerShareableResource } from "../sharing/registry.js";
import { createSharesTable } from "../sharing/schema.js";
import { AppSyncState, registerChangeDeliveryAccess } from "./poll.js";

vi.mock("../db/ddl-guard.js", () => ({
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

const NOW = 1_800_000_000_000;

function makeDb(
  markers: Array<{
    session: string;
    ts: number;
    action: string;
    resourceType?: string;
    resourceId?: string;
    orgId?: string;
    resourceOrgId?: string;
  }>,
) {
  const persisted: Array<{ id: string; key: string; owner: string }> = [];
  const markerQueries: Array<{ sql: string; args: unknown[] }> = [];
  return {
    persisted,
    markerQueries,
    exec: {
      execute: vi.fn(
        async (query: string | { sql: string; args?: unknown[] }) => {
          const sql = typeof query === "string" ? query : query.sql;
          const args = typeof query === "string" ? [] : (query.args ?? []);

          if (/insert\s+into\s+sync_events/i.test(sql)) {
            persisted.push({
              id: String(args[0]),
              key: String(args[5] ?? ""),
              owner: String(args[6] ?? ""),
            });
            return { rows: [], rowsAffected: 1 };
          }
          if (/max\(updated_at\)/i.test(sql)) {
            const max =
              args[0] === "__action_change__"
                ? markers.reduce((a, m) => Math.max(a, m.ts), 0)
                : 0;
            return { rows: [{ max_ts: max }], rowsAffected: 0 };
          }
          if (
            sql.includes("application_state") &&
            args[0] === "__action_change__"
          ) {
            markerQueries.push({ sql, args });
            const since = typeof args[1] === "number" ? args[1] : -1;
            return {
              rows: markers
                .filter((m) => m.ts > since)
                .map((m) => ({
                  session_id: m.session,
                  value: JSON.stringify({
                    actionName: m.action,
                    owner: m.session,
                    ...(m.orgId ? { orgId: m.orgId } : {}),
                    ...(m.resourceOrgId
                      ? { resourceOrgId: m.resourceOrgId }
                      : {}),
                    ...(m.resourceType
                      ? {
                          resourceType: m.resourceType,
                          resourceId: m.resourceId,
                        }
                      : {}),
                  }),
                  updated_at: m.ts,
                })),
              rowsAffected: 0,
            };
          }
          return { rows: [], rowsAffected: 0 };
        },
      ),
    },
  };
}

describe("action marker replay on cold start", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS = "1";
  });
  afterEach(() => {
    vi.useRealTimers();
    delete process.env.AGENT_NATIVE_SYNC_EVENTS_ENABLE_IN_TESTS;
  });

  it("does not replay markers older than the replay window", async () => {
    const db = makeDb([
      { session: "ancient@x.com", ts: NOW - 60 * 86_400_000, action: "a" },
      { session: "old@x.com", ts: NOW - 3_600_000, action: "b" },
      { session: "recent@x.com", ts: NOW - 5_000, action: "c" },
    ]);
    const state = new AppSyncState({
      getDb: () => db.exec as never,
    });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });

    const bounded = db.markerQueries.find((q) =>
      q.sql.includes("updated_at > ?"),
    );
    expect(bounded).toBeDefined();
    expect(Number(bounded?.args[1])).toBe(NOW - 5_000 - 60_000);
    expect(db.persisted.map((p) => p.owner)).not.toContain("ancient@x.com");
    expect(db.persisted.map((p) => p.owner)).toContain("recent@x.com");
  });

  it("still replays a marker written just before boot", async () => {
    const db = makeDb([
      { session: "recent@x.com", ts: NOW - 5_000, action: "update-thing" },
    ]);
    const state = new AppSyncState({
      getDb: () => db.exec as never,
    });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });
    const bounded = db.markerQueries.find((q) =>
      q.sql.includes("updated_at > ?"),
    );
    expect(Number(bounded?.args[1])).toBeLessThan(NOW - 5_000);
  });

  it("applies a non-shareable resource's read policy to replayed markers", async () => {
    const resolver = vi.fn(
      async (
        id: string,
        ctx: { userEmail: string; orgId: string | undefined },
      ) => {
        if (ctx.userEmail === "error@x.com") throw new Error("read failed");
        return (
          id === "ticket-1" &&
          ctx.userEmail === "reader@x.com" &&
          ctx.orgId === "org-a"
        );
      },
    );
    registerChangeDeliveryAccess("restricted-ticket-repro", resolver);
    const db = makeDb([
      {
        session: "writer@x.com",
        orgId: "org-a",
        ts: NOW - 5_000,
        action: "update-ticket",
        resourceOrgId: "org-a",
        resourceType: "restricted-ticket-repro",
        resourceId: "ticket-1",
      },
      {
        session: "writer@x.com",
        orgId: "org-a",
        ts: NOW - 4_000,
        action: "update-ticket",
        resourceOrgId: "org-a",
        resourceType: "restricted-ticket-repro",
        resourceId: "ticket-2",
      },
    ]);
    const state = new AppSyncState({ getDb: () => db.exec as never });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });

    const read = (email: string, org: string | undefined) =>
      state.getCombinedChangesSinceForUser(0, email, org, false);
    expect((await read("reader@x.com", "org-a")).events).toMatchObject([
      { resourceId: "ticket-1" },
    ]);
    expect((await read("reader@x.com", "org-b")).events).toEqual([]);
    expect((await read("stranger@x.com", "org-a")).events).toEqual([]);
    expect((await read("writer@x.com", "org-a")).events).toEqual([]);
    expect((await read("", "org-a")).events).toEqual([]);
    await expect(read("error@x.com", "org-a")).resolves.toMatchObject({
      events: [],
      unreadable: [{ type: "access-unavailable" }],
    });
    expect(resolver).toHaveBeenCalledWith("ticket-1", {
      userEmail: "reader@x.com",
      orgId: "org-a",
    });
    expect(resolver).toHaveBeenCalledWith("ticket-2", {
      userEmail: "reader@x.com",
      orgId: "org-a",
    });
  });

  it("does not reuse pre-registration access or revoked cached grants", async () => {
    const db = makeDb([
      {
        session: "writer@x.com",
        ts: NOW - 5_000,
        action: "update-ticket",
        resourceOrgId: "org-a",
        resourceType: "late-policy-repro",
        resourceId: "ticket-1",
      },
    ]);
    const state = new AppSyncState({
      getDb: () => db.exec as never,
      resolveAccess: async () => ({ role: "viewer" }),
    });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });
    const read = () =>
      state.getCombinedChangesSinceForUser(0, "reader@x.com", "org-a", false);
    expect((await read()).events).toHaveLength(1);
    let allowed = false;
    registerChangeDeliveryAccess("late-policy-repro", async () => allowed);
    expect((await read()).events).toEqual([]);
    allowed = true;
    state.invalidateCollabAccessCache("late-policy-repro", "ticket-1");
    expect((await read()).events).toHaveLength(1);
    allowed = false;
    state.invalidateCollabAccessCache("late-policy-repro", "ticket-1");
    expect((await read()).events).toEqual([]);
  });

  it("keeps access decisions separate for resource IDs containing delimiters", async () => {
    registerChangeDeliveryAccess("pipe-ticket", async () => true);
    registerChangeDeliveryAccess("pipe-ticket|group", async () => false);
    const db = makeDb([
      {
        session: "writer@x.com",
        ts: NOW - 5_000,
        action: "update-ticket",
        resourceOrgId: "org-a",
        resourceType: "pipe-ticket",
        resourceId: "group|row",
      },
      {
        session: "writer@x.com",
        ts: NOW - 4_000,
        action: "update-ticket",
        resourceOrgId: "org-a",
        resourceType: "pipe-ticket|group",
        resourceId: "row",
      },
    ]);
    const state = new AppSyncState({ getDb: () => db.exec as never });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });
    expect(
      (
        await state.getCombinedChangesSinceForUser(
          0,
          "reader@x.com",
          "org-a",
          false,
        )
      ).events,
    ).toMatchObject([{ resourceType: "pipe-ticket", resourceId: "group|row" }]);
  });

  it("skips an unregistered foreign resource for non-owners", async () => {
    const db = makeDb([
      {
        session: "writer@x.com",
        ts: NOW - 5_000,
        action: "update-ticket",
        resourceType: "unknown-ticket-repro",
        resourceId: "ticket-1",
      },
    ]);
    const state = new AppSyncState({ getDb: () => db.exec as never });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });
    const result = await state.getCombinedChangesSinceForUser(
      0,
      "reader@x.com",
      "org-a",
      false,
    );
    expect(result.events).toEqual([]);
    expect(result.unreadable).toBeUndefined();
  });

  it("rejects invalid resolver results and conflicting registrations", async () => {
    const resolver = async () => "yes" as unknown as boolean;
    registerChangeDeliveryAccess("invalid-ticket-repro", resolver);
    registerChangeDeliveryAccess("invalid-ticket-repro", resolver);
    expect(() =>
      registerChangeDeliveryAccess("invalid-ticket-repro", async () => true),
    ).toThrow();
    const db = makeDb([
      {
        session: "writer@x.com",
        ts: NOW - 5_000,
        action: "update-ticket",
        resourceOrgId: "org-a",
        resourceType: "invalid-ticket-repro",
        resourceId: "ticket-1",
      },
    ]);
    const state = new AppSyncState({ getDb: () => db.exec as never });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });
    await expect(
      state.getCombinedChangesSinceForUser(0, "reader@x.com", "org-a", false),
    ).resolves.toMatchObject({
      events: [],
      unreadable: [{ type: "access-unavailable" }],
    });

    const share = (type: string) =>
      registerShareableResource({
        type,
        resourceTable: {},
        sharesTable: {},
        displayName: "Test",
        getDb: () => ({}),
      });
    share("existing-share-repro");
    expect(() =>
      registerChangeDeliveryAccess("existing-share-repro", async () => true),
    ).toThrow();
    registerChangeDeliveryAccess("late-share-repro", async () => true);
    const laterDb = makeDb([
      {
        session: "writer@x.com",
        ts: NOW - 5_000,
        action: "update-ticket",
        resourceOrgId: "org-a",
        resourceType: "late-share-repro",
        resourceId: "ticket-1",
      },
    ]);
    const later = new AppSyncState({ getDb: () => laterDb.exec as never });
    await later.seedVersionFromDb();
    await later.checkExternalDbChanges({ durableEvents: false });
    expect(
      (
        await later.getCombinedChangesSinceForUser(
          0,
          "reader@x.com",
          "org-a",
          false,
        )
      ).events,
    ).toHaveLength(1);
    share("late-share-repro");
    await expect(
      later.getCombinedChangesSinceForUser(0, "reader@x.com", "org-a", false),
    ).resolves.toMatchObject({
      events: [],
      unreadable: [{ type: "access-unavailable" }],
    });
    await expect(
      later.getCombinedChangesSinceForUser(0, "writer@x.com", "org-a", false),
    ).resolves.toMatchObject({
      events: [],
      unreadable: [{ type: "access-unavailable" }],
    });
  });

  it("uses the real sharing policy for types without a delivery registration", async () => {
    vi.useRealTimers();
    const pg = await createTestPglite();
    try {
      await pg.exec(`
        CREATE TABLE replay_docs (id TEXT PRIMARY KEY, owner_email TEXT NOT NULL, org_id TEXT, visibility TEXT NOT NULL);
        CREATE TABLE replay_doc_shares (id TEXT PRIMARY KEY, resource_id TEXT NOT NULL, principal_type TEXT NOT NULL, principal_id TEXT NOT NULL, role TEXT NOT NULL, created_by TEXT NOT NULL, created_at TEXT NOT NULL, notified_at TEXT);
      `);
      const docs = table("replay_docs", {
        id: text("id").primaryKey(),
        ...ownableColumns(),
      });
      const shares = createSharesTable("replay_doc_shares");
      const sharedDb = drizzle(pg.db);
      await sharedDb.insert(docs).values({
        id: "doc-1",
        ownerEmail: "writer@x.com",
        visibility: "private",
      });
      await sharedDb.insert(shares).values({
        id: "grant-1",
        resourceId: "doc-1",
        principalType: "user",
        principalId: "reader@x.com",
        role: "viewer",
        createdBy: "writer@x.com",
        createdAt: "2026-01-01",
      });
      registerShareableResource({
        type: "share-fallback-repro",
        resourceTable: docs,
        sharesTable: shares,
        displayName: "Document",
        getDb: () => sharedDb,
      });
      const markerDb = makeDb([
        {
          session: "writer@x.com",
          ts: NOW - 5_000,
          action: "update-document",
          resourceType: "share-fallback-repro",
          resourceId: "doc-1",
        },
      ]);
      const state = new AppSyncState({ getDb: () => markerDb.exec as never });
      await state.seedVersionFromDb();
      await state.checkExternalDbChanges({ durableEvents: false });
      expect(
        (
          await state.getCombinedChangesSinceForUser(
            0,
            "reader@x.com",
            undefined,
            false,
          )
        ).events,
      ).toMatchObject([{ resourceId: "doc-1" }]);
      expect(
        (
          await state.getCombinedChangesSinceForUser(
            0,
            "stranger@x.com",
            undefined,
            false,
          )
        ).events,
      ).toEqual([]);
    } finally {
      await pg.close();
    }
  });

  it("replays a resource-scoped marker so collaborators can see the action", async () => {
    const db = makeDb([
      {
        session: "owner@x.com",
        ts: NOW - 5_000,
        action: "update-document",
        resourceType: "document",
        resourceId: "doc-1",
      },
    ]);
    const state = new AppSyncState({
      getDb: () => db.exec as never,
      resolveAccess: async (_type, id, ctx) =>
        id === "doc-1" && ctx.userEmail === "collaborator@x.com"
          ? ({ role: "viewer" } as never)
          : null,
    });
    await state.seedVersionFromDb();
    await state.checkExternalDbChanges({ durableEvents: false });

    const [event] = state.getChangesSince(0).events;
    expect(event).toMatchObject({
      source: "action",
      key: "update-document",
      owner: "owner@x.com",
      resourceType: "document",
      resourceId: "doc-1",
    });
    expect(
      state.canSeeChangeForUser(event, "collaborator@x.com", undefined),
    ).toBe(false);
    await vi.advanceTimersByTimeAsync(0);
    expect(
      state.canSeeChangeForUser(event, "collaborator@x.com", undefined),
    ).toBe(true);
    expect(state.canSeeChangeForUser(event, "stranger@x.com", undefined)).toBe(
      false,
    );
  });
});
