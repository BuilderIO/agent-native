import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getRequestUserEmail: vi.fn(),
  listOAuthAccountsByOwner: vi.fn(),
  listWorkspaceConnectionsForApp: vi.fn(),
  resolveWorkspaceConnectionForApp: vi.fn(),
  readSettings: vi.fn(),
  readInboxThreads: vi.fn(),
  readInboxTabWindows: vi.fn(),
  readCachedLabels: vi.fn(),
  readSyncAccounts: vi.fn(),
  readInboxPushGeneration: vi.fn(),
  readGmailQuotaCooldowns: vi.fn(),
  getUserSetting: vi.fn(),
  readLocalEmails: vi.fn(),
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestUserEmail: mocks.getRequestUserEmail,
  buildDeepLink: (input: any) => `/_agent-native/open?${JSON.stringify(input)}`,
}));

vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: mocks.getUserSetting,
}));

vi.mock("@agent-native/core/oauth-tokens", () => ({
  listOAuthAccountsByOwner: mocks.listOAuthAccountsByOwner,
}));

vi.mock("@agent-native/core/workspace-connections", () => ({
  listWorkspaceConnectionsForApp: mocks.listWorkspaceConnectionsForApp,
  resolveWorkspaceConnectionForApp: mocks.resolveWorkspaceConnectionForApp,
}));

vi.mock("../server/lib/google-auth.js", () => {
  throw new Error("list-inbox-threads must not load Gmail auth helpers");
});

vi.mock("../server/lib/inbox-sync.js", () => {
  throw new Error("list-inbox-threads must not load inbox sync helpers");
});

vi.mock("../server/lib/local-email-store.js", () => ({
  readLocalEmails: mocks.readLocalEmails,
}));

vi.mock("../server/lib/mail-settings.js", () => ({
  readSettings: mocks.readSettings,
}));

vi.mock("../server/lib/inbox-store.js", () => ({
  readInboxThreads: mocks.readInboxThreads,
  readInboxTabWindows: mocks.readInboxTabWindows,
  readCachedLabels: mocks.readCachedLabels,
  // Fixtures list only the sync columns a test cares about; the store always
  // returns the pending and degraded fields.
  readSyncAccounts: async (...args: unknown[]) =>
    ((await mocks.readSyncAccounts(...args)) as any[]).map((account) => ({
      hydratePendingIds: [],
      archivePendingIds: [],
      degraded: { hydrate: [], verify: [], kind: null },
      corrupt: {},
      ...account,
    })),
  readInboxPushGeneration: mocks.readInboxPushGeneration,
  readGmailQuotaCooldowns: mocks.readGmailQuotaCooldowns,
  inboxRowToItem: (row: any) => ({
    id: row.latestMessageId,
    threadId: row.threadId,
    from: { name: row.fromName ?? "", email: row.fromEmail ?? "" },
    to: row.to ?? [],
    subject: row.subject ?? "",
    snippet: row.snippet ?? "",
    body: "",
    date: new Date(row.latestDate).toISOString(),
    isRead: !row.isUnread,
    isStarred: !!row.isStarred,
    isArchived: !row.inInbox,
    isTrashed: row.labelIds?.includes("TRASH") ?? false,
    labelIds: row.labelIds ?? [],
    accountEmail: row.accountEmail,
    messageCount: row.messageCount ?? 1,
    unreadCount: row.unreadCount ?? (row.isUnread ? 1 : 0),
    messageIds: row.messageIds ?? [row.latestMessageId],
    isAutomated: row.isAutomated,
    classificationNeedsRefresh: row.classificationNeedsRefresh,
  }),
}));

import { ALL_TAB_ID } from "../shared/inbox-threads.js";
import action from "./list-inbox-threads";

// The SQL windows are verified against the in-memory partition in
// server/lib/inbox-store.tab-windows-pglite.spec.ts. Here the same partition
// stands in for the store so the action's assembly is tested on the same rows.
mocks.readInboxTabWindows.mockImplementation(async (params: any) => {
  const { inboxRowToItem } = await import("../server/lib/inbox-store.js");
  const { inMemoryTabWindows } =
    await import("../server/lib/inbox-tab-windows.fake.js");
  const rows = await mocks.readInboxThreads(params.ownerEmail, {
    accountEmails: params.accountEmails,
  });
  return inMemoryTabWindows(rows, params, (row) =>
    inboxRowToItem(row, undefined),
  );
});

const OWNER = "owner@example.com";

function row(overrides: Partial<any>): any {
  return {
    threadId: "t1",
    accountEmail: "owner@example.com",
    latestMessageId: "m1",
    latestDate: Date.now(),
    fromName: "Ada",
    fromEmail: "ada@example.com",
    to: [],
    subject: "Hi",
    snippet: "",
    inInbox: true,
    isUnread: true,
    isStarred: false,
    isAutomated: false,
    labelIds: [],
    messageCount: 1,
    unreadCount: 1,
    messageIds: ["m1"],
    ...overrides,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getRequestUserEmail.mockReturnValue(OWNER);
  mocks.listOAuthAccountsByOwner.mockResolvedValue([
    {
      accountId: OWNER,
      tokens: { scope: "https://www.googleapis.com/auth/gmail.modify" },
    },
  ]);
  mocks.listWorkspaceConnectionsForApp.mockResolvedValue([]);
  mocks.resolveWorkspaceConnectionForApp.mockResolvedValue({
    available: false,
    connection: null,
  });
  mocks.readSyncAccounts.mockResolvedValue([
    {
      accountEmail: OWNER,
      status: "idle",
      historyId: "100",
      fullSyncPageToken: null,
      lastPushGeneration: 0,
      lastSyncedAt: Date.now(),
      lastError: null,
      labels: null,
    },
  ]);
  mocks.readInboxPushGeneration.mockResolvedValue(0);
  mocks.readGmailQuotaCooldowns.mockResolvedValue(new Map());
  mocks.readSettings.mockResolvedValue({
    combineInbox: false,
    pinnedLabels: undefined,
    savedFilters: [],
    labelAliases: {},
  });
  mocks.readCachedLabels.mockResolvedValue({
    labels: [],
    labelMapByAccount: new Map(),
  });
  mocks.readInboxThreads.mockResolvedValue([]);
  mocks.readLocalEmails.mockResolvedValue([]);
  mocks.getUserSetting.mockResolvedValue(undefined);
});

describe("list-inbox-threads action", () => {
  it("offers older cached classifications for explicit loading", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({
        threadId: "legacy",
        isAutomated: null,
        classificationNeedsRefresh: true,
      }),
    ]);
    const result = await action.run(
      { tab: "important", limit: 50, offset: 0 },
      undefined as unknown as Parameters<typeof action.run>[1],
    );
    expect(result.hasLegacyClassification).toBe(true);
  });
  it("marks split counts as incomplete while cached classification is unknown", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({ threadId: "unknown", isAutomated: null }),
    ]);
    const result = await action.run(
      { tab: "important", limit: 50, offset: 0 },
      undefined as unknown as Parameters<typeof action.run>[1],
    );
    expect(result.tabs.find((tab) => tab.id === "important")).toMatchObject({
      total: 0,
      totalIsLowerBound: true,
    });
  });
  it("reports a Gmail cooldown as read state next to the rows instead of failing", async () => {
    const until = Date.now() + 40_000;
    mocks.readInboxThreads.mockResolvedValue([row({})]);
    mocks.readGmailQuotaCooldowns.mockResolvedValue(new Map([[OWNER, until]]));

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.items).toHaveLength(1);
    expect(result.read).toMatchObject({
      freshness: "cached",
      cooldownUntil: until,
    });
    expect(result.read?.retryAfterMs).toBeGreaterThan(0);
    expect(result.read?.staleSince).toBeLessThanOrEqual(Date.now());
  });

  it("reports rows as live when no account is cooling down", async () => {
    mocks.readInboxThreads.mockResolvedValue([row({})]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.read).toEqual({ freshness: "live" });
  });

  it("marks cooled-down rows stale once the last sync is old", async () => {
    mocks.readInboxThreads.mockResolvedValue([row({})]);
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        lastPushGeneration: 0,
        lastSyncedAt: Date.now() - 30 * 60_000,
        lastError: null,
        labels: null,
      },
    ]);
    mocks.readGmailQuotaCooldowns.mockResolvedValue(
      new Map([[OWNER, Date.now() + 40_000]]),
    );

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.read?.freshness).toBe("stale");
  });

  it("exposes a rejected credential as the typed needs_reauth account state", async () => {
    mocks.readInboxThreads.mockResolvedValue([row({})]);
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "needs_reauth",
        historyId: "100",
        fullSyncPageToken: null,
        lastPushGeneration: 0,
        lastSyncedAt: Date.now() - 60_000,
        lastError: "Google API error (401): invalid authentication credentials",
        labels: null,
      },
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.accounts).toEqual([
      expect.objectContaining({
        accountEmail: OWNER,
        state: "needs_reauth",
        error: expect.stringContaining("401"),
      }),
    ]);
  });

  it("shows All first by default and returns every inbox thread in it", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({ threadId: "t1", latestMessageId: "m1", isAutomated: false }),
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.tabs.map((t) => t.id)).toEqual([
      "__inbox_all__",
      "important",
      "other",
    ]);
    expect(result.activeTabId).toBe("__inbox_all__");
    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
    expect(result.tabs.find((t) => t.id === "__inbox_all__")?.total).toBe(1);
  });

  it("omits All when the user hides its tab", async () => {
    mocks.readInboxThreads.mockResolvedValue([]);
    mocks.readSettings.mockResolvedValue({
      combineInbox: false,
      showAllTab: false,
      pinnedLabels: undefined,
      savedFilters: [],
      labelAliases: {},
    });

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.tabs.map((t) => t.id)).toEqual(["important", "other"]);
  });

  it("falls back to the first tab for an unrecognized `tab` id (back-compat)", async () => {
    mocks.readInboxThreads.mockResolvedValue([row({})]);

    const result = await action.run(
      { tab: "not-a-real-tab", limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.activeTabId).toBe("__inbox_all__");
  });

  it("still accepts the legacy 'other'/'important'/'inbox' tab ids", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({ threadId: "t1", isAutomated: true }),
    ]);

    const result = await action.run(
      { tab: "other", limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.activeTabId).toBe("other");
    expect(result.items).toHaveLength(1);
  });

  it("paginates the active tab with offset/limit without changing tab counts", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({ threadId: "t1", latestMessageId: "m1" }),
      row({ threadId: "t2", latestMessageId: "m2" }),
      row({ threadId: "t3", latestMessageId: "m3" }),
    ]);

    const page = await action.run(
      { limit: 2, offset: 1 } as any,
      undefined as any,
    );

    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(3);
    expect(page.tabs.find((t) => t.id === "important")?.total).toBe(3);
  });

  it("unreadOnly filters the page but leaves tab counts unchanged", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({
        threadId: "t1",
        latestMessageId: "m1",
        isUnread: true,
        unreadCount: 1,
      }),
      row({
        threadId: "t2",
        latestMessageId: "m2",
        isUnread: false,
        unreadCount: 0,
      }),
    ]);

    const result = await action.run(
      { unreadOnly: true, limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.items).toHaveLength(1);
    expect(result.items[0].threadId).toBe("t1");
    expect(result.total).toBe(2);
    expect(result.complete).toBe(false);
    expect(result.tabs.find((t) => t.id === "important")?.total).toBe(2);
    expect(result.tabs.find((t) => t.id === "important")?.unread).toBe(1);
  });

  it("inboxFilter narrows the page to the Filter menu's rules and leaves tab counts unchanged", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({
        threadId: "t1",
        latestMessageId: "m1",
        isUnread: true,
        unreadCount: 1,
        isStarred: false,
      }),
      row({
        threadId: "t2",
        latestMessageId: "m2",
        isUnread: false,
        unreadCount: 0,
        isStarred: true,
      }),
      row({
        threadId: "t3",
        latestMessageId: "m3",
        isUnread: false,
        unreadCount: 0,
        isStarred: false,
      }),
    ]);

    const starred = await action.run({
      inboxFilter: "r=starred:is_checked",
      limit: 50,
      offset: 0,
    });

    expect(starred.items.map((item) => item.threadId)).toEqual(["t2"]);
    expect(starred.complete).toBe(false);
    expect(starred.hasMore).toBe(false);
    expect(starred.tabs.find((t) => t.id === "important")?.total).toBe(3);

    const either = await action.run({
      inboxFilter: "match=any&r=unread:is_checked&r=starred:is_checked",
      limit: 50,
      offset: 0,
    });

    expect(either.items.map((item) => item.threadId).sort()).toEqual([
      "t1",
      "t2",
    ]);

    const both = await action.run({
      inboxFilter: "r=starred:is_checked",
      unreadOnly: true,
      limit: 50,
      offset: 0,
    });

    expect(both.items).toEqual([]);
  });

  it("rejects an inboxFilter with no rule the inbox reads instead of returning the whole inbox", async () => {
    mocks.readInboxThreads.mockResolvedValue([row({ threadId: "t1" })]);

    await expect(
      action.run({ inboxFilter: "r=label:is_checked", limit: 50, offset: 0 }),
    ).rejects.toMatchObject({ errorCode: "invalid_inbox_filter" });
  });

  it("rejects an inboxFilter it can only partly read", async () => {
    mocks.readInboxThreads.mockResolvedValue([row({ threadId: "t1" })]);

    await expect(
      action.run({
        inboxFilter: "r=unread:is_checked&r=unknown:is_checked",
        limit: 50,
        offset: 0,
      }),
    ).rejects.toMatchObject({ errorCode: "invalid_inbox_filter" });
    await expect(
      action.run({
        inboxFilter:
          "match=all&match=any&r=unread:is_checked&r=starred:is_checked",
        limit: 50,
        offset: 0,
      }),
    ).rejects.toMatchObject({ errorCode: "invalid_inbox_filter" });
  });

  it.each([
    ["the SQL windows", []],
    ["the in-memory partition", ["work"]],
  ])(
    "reads the whole inbox for a filtered read with no tab while All is hidden, through %s",
    async (_path, pinnedLabels) => {
      mocks.readSettings.mockResolvedValue({
        combineInbox: false,
        showAllTab: false,
        pinnedLabels,
        savedFilters: [],
        labelAliases: {},
      });
      mocks.readInboxThreads.mockResolvedValue([
        row({ threadId: "t1", latestMessageId: "m1", latestDate: 3 }),
        row({
          threadId: "t2",
          latestMessageId: "m2",
          latestDate: 2,
          isAutomated: true,
        }),
        row({
          threadId: "t3",
          latestMessageId: "m3",
          latestDate: 1,
          isUnread: false,
          unreadCount: 0,
        }),
      ]);

      const tabless = await action.run({
        inboxFilter: "r=unread:is_checked",
        limit: 50,
        offset: 0,
      });

      expect(tabless.items.map((item) => item.threadId)).toEqual(["t1", "t2"]);
      expect(tabless.activeTabId).toBe(ALL_TAB_ID);
      expect(tabless.tabs.map((tab) => tab.id)).not.toContain(ALL_TAB_ID);
      expect(tabless.tabs.find((tab) => tab.id === "other")?.total).toBe(1);

      const important = await action.run({
        tab: "important",
        inboxFilter: "r=unread:is_checked",
        limit: 50,
        offset: 0,
      });

      expect(important.items.map((item) => item.threadId)).toEqual(["t1"]);
      expect(important.activeTabId).toBe("important");

      const unfiltered = await action.run({ limit: 50, offset: 0 });

      expect(unfiltered.activeTabId).toBe("important");
    },
  );

  it("reports initial progress from SQL without making Gmail or token-refresh calls", async () => {
    mocks.readInboxThreads.mockResolvedValue([]);
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: null,
        fullSyncPageToken: "next-page",
        lastPushGeneration: 0,
        lastSyncedAt: null,
        lastError: null,
        labels: null,
      },
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.syncing).toBe(true);
    expect(result.accounts[0]).toMatchObject({
      accountEmail: OWNER,
      state: "initial",
      backfillPending: true,
    });
    expect(mocks.readInboxThreads).toHaveBeenCalledWith(OWNER, {
      accountEmails: [OWNER],
    });
    expect(mocks.readInboxPushGeneration).toHaveBeenCalledWith(OWNER, OWNER);
  });

  it("does not report foreground syncing solely for ready backfill while marking cached totals as lower bounds", async () => {
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        fullSyncPhase: "reconcile",
        lastPushGeneration: 4,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: null,
      },
    ]);
    mocks.readInboxThreads.mockResolvedValue([row({})]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.syncing).toBe(false);
    expect(result.accounts[0]).toMatchObject({
      state: "ready",
      backfillPending: true,
    });
    expect(result.tabs.find((tab) => tab.id === "__inbox_all__")).toMatchObject(
      { total: 1, totalIsLowerBound: true },
    );
  });

  it("reports persisted degraded and pending sync work after a reload, like the sync step", async () => {
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        fullSyncPhase: null,
        hydratePendingIds: ["t9"],
        archivePendingIds: [],
        degraded: { hydrate: ["bad"], verify: ["worse"], kind: "http_500" },
        lastPushGeneration: 0,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: null,
      },
    ]);
    mocks.readInboxThreads.mockResolvedValue([row({})]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.accounts[0]).toMatchObject({
      state: "ready",
      backfillPending: true,
      degraded: { count: 2, kind: "http_500" },
    });
  });

  it("treats degraded threads as an incomplete list even while no retry is due", async () => {
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        fullSyncPhase: null,
        degraded: {
          hydrate: ["bad"],
          verify: [],
          kind: "http_500",
          attempts: { "h:bad": { count: 4, nextAt: Date.now() + 3_600_000 } },
        },
        lastPushGeneration: 0,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: null,
      },
    ]);
    mocks.readInboxThreads.mockResolvedValue([row({})]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.accounts[0].degraded).toMatchObject({ count: 1 });
    expect(result.syncing).toBe(false);
    expect(result.complete).toBe(false);
    expect(result.tabs.find((tab) => tab.id === "__inbox_all__")).toMatchObject(
      { totalIsLowerBound: true },
    );
  });

  it("reports a capped inbox as a lower bound that is not complete", async () => {
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        fullSyncPhase: null,
        inboxCapped: true,
        lastPushGeneration: 0,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: null,
      },
    ]);
    mocks.readInboxThreads.mockResolvedValue([row({})]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.accounts[0]).toMatchObject({
      state: "ready",
      reachedCap: true,
    });
    expect(result.syncing).toBe(false);
    expect(result.reachedCap).toBe(true);
    expect(result.complete).toBe(false);
    expect(result.tabs.find((tab) => tab.id === "__inbox_all__")).toMatchObject(
      { totalIsLowerBound: true },
    );
  });

  it("exposes a pending SQL push generation so the client can request incremental sync", async () => {
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        lastPushGeneration: 1,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: null,
      },
    ]);
    mocks.readInboxPushGeneration.mockResolvedValue(2);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.syncing).toBe(true);
    expect(result.accounts[0]).toMatchObject({
      state: "ready",
      pushPending: true,
    });
  });

  it("uses observed rows for lower-bound counts during backfill", async () => {
    mocks.readSettings.mockResolvedValue({
      combineInbox: false,
      pinnedLabels: ["projects"],
      savedFilters: [],
      labelAliases: {},
    });
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: "older-page",
        lastPushGeneration: 0,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: [
          {
            id: "INBOX",
            name: "INBOX",
            threadsTotal: 12,
            threadsUnread: 3,
          },
          {
            id: "Label_123",
            name: "Projects",
            threadsTotal: 7,
            threadsUnread: 2,
          },
          {
            id: "Label_456",
            name: "Inbox",
            threadsTotal: 90,
            threadsUnread: 9,
          },
        ],
      },
    ]);
    mocks.readCachedLabels.mockResolvedValue({
      labels: [{ id: "projects", name: "Projects", type: "user" }],
      labelMapByAccount: new Map([
        [OWNER, new Map([["Label_123", "Projects"]])],
      ]),
    });
    mocks.readInboxThreads.mockResolvedValue([
      row({ threadId: "project-thread", labelIds: ["projects"] }),
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.tabs.find((tab) => tab.id === "__inbox_all__")).toMatchObject(
      { total: 1, unread: 1, totalIsLowerBound: true },
    );
    expect(result.tabs.find((tab) => tab.id === "projects")).toMatchObject({
      total: 1,
      unread: 1,
      totalIsLowerBound: true,
    });
  });

  it("uses local inbox counts after backfill when cached labels remain stale after archive", async () => {
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: OWNER,
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        lastPushGeneration: 0,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: [
          {
            id: "INBOX",
            name: "INBOX",
            threadsTotal: 1,
            threadsUnread: 1,
          },
        ],
      },
    ]);
    mocks.readInboxThreads.mockResolvedValue([]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.tabs.find((tab) => tab.id === "__inbox_all__")).toMatchObject(
      { total: 0, unread: 0 },
    );
    expect(
      result.tabs.find((tab) => tab.id === "__inbox_all__")?.totalIsLowerBound,
    ).toBeUndefined();
  });

  it("reports the offset cap as reachedCap with no next page", async () => {
    mocks.readInboxThreads.mockResolvedValue(
      Array.from({ length: 2_100 }, (_, index) =>
        row({
          threadId: `t${index}`,
          latestMessageId: `m${index}`,
          latestDate: 1_000_000 - index,
        }),
      ),
    );

    const atCap = await action.run(
      { tab: "__inbox_all__", limit: 50, offset: 1_950 } as any,
      undefined as any,
    );
    expect(atCap.items).toHaveLength(50);
    expect(atCap.reachedCap).toBe(true);
    expect(atCap.hasMore).toBe(false);

    const firstPage = await action.run(
      { tab: "__inbox_all__", limit: 50, offset: 0 } as any,
      undefined as any,
    );
    expect(firstPage.reachedCap).toBe(false);
    expect(firstPage.hasMore).toBe(true);
  });

  it("clamps a page that would run past the cap to the rows below it", async () => {
    mocks.readInboxThreads.mockResolvedValue(
      Array.from({ length: 2_100 }, (_, index) =>
        row({
          threadId: `t${index}`,
          latestMessageId: `m${index}`,
          latestDate: 1_000_000 - index,
        }),
      ),
    );

    const result = await action.run(
      { tab: "__inbox_all__", limit: 200, offset: 1_999 } as any,
      undefined as any,
    );

    expect(result.items.map((item) => item.threadId)).toEqual(["t1999"]);
    expect(result.reachedCap).toBe(true);
    expect(result.hasMore).toBe(false);
  });

  it("keeps automated mail out of Important even with a priority label", async () => {
    mocks.readCachedLabels.mockResolvedValue({
      labels: [],
      labelMapByAccount: new Map([
        [OWNER, new Map([["Label_ai", "agent-native-important"]])],
      ]),
    });
    mocks.readInboxThreads.mockResolvedValue([
      row({
        threadId: "ai-auto",
        latestMessageId: "m-ai-auto",
        latestDate: 3000,
        labelIds: ["Label_ai"],
        isAutomated: true,
      }),
      row({
        threadId: "plain",
        latestMessageId: "m-plain",
        latestDate: 2000,
        labelIds: [],
      }),
      row({
        threadId: "auto",
        latestMessageId: "m-auto",
        latestDate: 1000,
        labelIds: [],
        isAutomated: true,
      }),
    ]);

    const result = await action.run(
      { tab: "important", limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.activeTabId).toBe("important");
    expect(result.tabs.find((t) => t.id === "important")).toMatchObject({
      total: 1,
      unread: 1,
    });
    expect(result.tabs.find((t) => t.id === "other")?.total).toBe(2);
    expect(result.items.map((item) => item.threadId)).toEqual(["plain"]);
    expect(result.items[0]?.isAutomated).toBe(false);
  });

  it("keeps threads a pinned label or saved filter claims out of Important and Other", async () => {
    mocks.readSettings.mockResolvedValue({
      combineInbox: false,
      pinnedLabels: ["important", "work"],
      savedFilters: [{ id: "pitches", name: "Pitches", query: "label:pitch" }],
      labelAliases: {},
    });
    mocks.readInboxThreads.mockResolvedValue([
      row({ threadId: "work", latestDate: 5, labelIds: ["work"] }),
      row({ threadId: "pitch", latestDate: 4, labelIds: ["pitch"] }),
      row({
        threadId: "automated-pitch",
        latestDate: 3,
        labelIds: ["pitch"],
        isAutomated: true,
      }),
      row({ threadId: "plain", latestDate: 2 }),
      row({ threadId: "automated", latestDate: 1, isAutomated: true }),
    ]);
    const read = async (tab?: string) =>
      (
        await action.run({ ...(tab ? { tab } : {}), limit: 50, offset: 0 })
      ).items.map((item) => item.threadId);

    expect(await read("important")).toEqual(["plain"]);
    expect(await read("other")).toEqual(["automated"]);
    expect(await read("work")).toEqual(["work"]);
    expect(await read("pitches")).toEqual(["pitch", "automated-pitch"]);
    expect(await read()).toEqual([
      "work",
      "pitch",
      "automated-pitch",
      "plain",
      "automated",
    ]);
  });
});

describe("list-inbox-threads action — local mode (no connected Google account)", () => {
  function localEmail(overrides: Partial<any> = {}): any {
    return {
      id: "m1",
      threadId: "t1",
      from: { name: "Ada", email: "ada@example.com" },
      to: [],
      subject: "Hi",
      snippet: "",
      body: "",
      date: new Date().toISOString(),
      isRead: false,
      isStarred: false,
      isArchived: false,
      isTrashed: false,
      isDraft: false,
      labelIds: ["inbox"],
      ...overrides,
    };
  }

  beforeEach(() => {
    mocks.listOAuthAccountsByOwner.mockResolvedValue([]);
    mocks.readSyncAccounts.mockResolvedValue([]);
  });

  it("never calls the synced-store path when no Google account is connected", async () => {
    mocks.readLocalEmails.mockResolvedValue([localEmail()]);

    await action.run({ limit: 50, offset: 0 } as any, undefined as any);

    expect(mocks.readInboxThreads).not.toHaveBeenCalled();
  });

  it("ignores a stale sync row when no current OAuth or managed grant exists", async () => {
    mocks.readSyncAccounts.mockResolvedValue([
      {
        accountEmail: "disconnected@example.com",
        status: "idle",
        historyId: "100",
        fullSyncPageToken: null,
        lastPushGeneration: 0,
        lastSyncedAt: Date.now(),
        lastError: null,
        labels: null,
      },
    ]);
    mocks.readLocalEmails.mockResolvedValue([localEmail()]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(mocks.readInboxThreads).not.toHaveBeenCalled();
    expect(mocks.readLocalEmails).toHaveBeenCalledWith(OWNER);
    expect(result.accounts).toEqual([]);
    expect(result.items).toHaveLength(1);
  });

  it("groups local messages into one thread item with unified counts and reports no accounts/syncing", async () => {
    mocks.readLocalEmails.mockResolvedValue([
      localEmail({
        id: "m1",
        threadId: "t1",
        isRead: false,
        date: "2024-01-01T00:00:00Z",
      }),
      localEmail({
        id: "m2",
        threadId: "t1",
        isRead: true,
        date: "2024-01-02T00:00:00Z",
      }),
      localEmail({ id: "m3", threadId: "t2", isArchived: true }),
      localEmail({ id: "m4", threadId: "t3", isTrashed: true }),
      localEmail({ id: "m5", threadId: "t4", isDraft: true }),
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.accounts).toEqual([]);
    expect(result.syncing).toBe(false);
    expect(result.items).toHaveLength(1);
    const item = result.items[0];
    expect(item.threadId).toBe("t1");
    expect(item.id).toBe("m2");
    expect(item.messageCount).toBe(2);
    expect(item.unreadCount).toBe(1);
    expect(item.messageIds.sort()).toEqual(["m1", "m2"]);
  });

  it("excludes sent-only threads but keeps sent replies in inbox threads", async () => {
    mocks.readLocalEmails.mockResolvedValue([
      localEmail({
        id: "sent-only",
        threadId: "sent-only-thread",
        isSent: true,
        labelIds: ["sent"],
      }),
      localEmail({
        id: "received",
        threadId: "reply-thread",
        labelIds: ["inbox"],
        date: "2024-01-01T00:00:00Z",
      }),
      localEmail({
        id: "reply",
        threadId: "reply-thread",
        isSent: true,
        labelIds: ["sent"],
        date: "2024-01-02T00:00:00Z",
      }),
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.total).toBe(1);
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toMatchObject({
      id: "reply",
      threadId: "reply-thread",
      messageCount: 2,
      messageIds: ["received", "reply"],
    });
    expect(result.tabs.find((tab) => tab.id === "__inbox_all__")?.total).toBe(
      1,
    );
  });

  it("runs the same tab partition: a promotions-labeled message lands in Other", async () => {
    mocks.readLocalEmails.mockResolvedValue([
      localEmail({
        id: "m1",
        threadId: "t1",
        labelIds: ["inbox", "promotions"],
      }),
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.tabs.map((t) => t.id)).toEqual([
      "__inbox_all__",
      "important",
      "other",
    ]);
    expect(result.activeTabId).toBe("__inbox_all__");
    expect(result.tabs.find((t) => t.id === "other")?.total).toBe(1);
    expect(result.tabs.find((t) => t.id === "important")?.total).toBe(0);
  });

  it("a personal-category sender lands in Important", async () => {
    mocks.readLocalEmails.mockResolvedValue([
      localEmail({ id: "m1", threadId: "t1", labelIds: ["inbox", "personal"] }),
    ]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(result.tabs.find((t) => t.id === "important")?.total).toBe(1);
    expect(result.tabs.find((t) => t.id === "other")?.total).toBe(0);
  });
});

describe("list-inbox-threads action — managed workspace grant (no per-user OAuth row)", () => {
  it("discovers a managed grant before its first sync row exists", async () => {
    mocks.listOAuthAccountsByOwner.mockResolvedValue([]);
    mocks.resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        accountId: "managed@example.com",
        status: "connected",
      },
    });
    mocks.readSyncAccounts.mockResolvedValue([]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(mocks.resolveWorkspaceConnectionForApp).toHaveBeenCalledWith({
      appId: "mail",
      provider: "gmail",
      requireConnected: true,
    });
    expect(mocks.listWorkspaceConnectionsForApp).not.toHaveBeenCalled();
    expect(mocks.readInboxThreads).toHaveBeenCalledWith(OWNER, {
      accountEmails: ["managed@example.com"],
    });
    expect(mocks.readLocalEmails).not.toHaveBeenCalled();
    expect(result.accounts).toMatchObject([
      { accountEmail: "managed@example.com", state: "initial" },
    ]);
    expect(result.syncing).toBe(true);
  });

  it("exposes only the managed account selected by the sync resolver", async () => {
    mocks.listOAuthAccountsByOwner.mockResolvedValue([]);
    mocks.listWorkspaceConnectionsForApp.mockResolvedValue([
      { accountId: "managed@example.com", status: "connected" },
      { accountId: "other-managed@example.com", status: "connected" },
    ]);
    mocks.resolveWorkspaceConnectionForApp.mockResolvedValue({
      available: true,
      connection: {
        accountId: "managed@example.com",
        status: "connected",
      },
    });
    mocks.readSyncAccounts.mockResolvedValue([]);

    const result = await action.run(
      { limit: 50, offset: 0 } as any,
      undefined as any,
    );

    expect(mocks.listWorkspaceConnectionsForApp).not.toHaveBeenCalled();
    expect(mocks.readInboxThreads).toHaveBeenCalledWith(OWNER, {
      accountEmails: ["managed@example.com"],
    });
    expect(result.accounts.map((account) => account.accountEmail)).toEqual([
      "managed@example.com",
    ]);
  });

  it("rejects a pagination offset past the deepest readable page", async () => {
    const { INBOX_MAX_PAGE_OFFSET } = await import("@shared/inbox-threads.js");
    const schema = (action as any).schema;
    // A page must start below the cap: the one starting at it is not readable.
    expect(
      schema.safeParse({ limit: 50, offset: INBOX_MAX_PAGE_OFFSET - 1 })
        .success,
    ).toBe(true);
    expect(
      schema.safeParse({ limit: 50, offset: INBOX_MAX_PAGE_OFFSET }).success,
    ).toBe(false);
    expect(
      schema.safeParse({ limit: 50, offset: INBOX_MAX_PAGE_OFFSET + 1 })
        .success,
    ).toBe(false);
    expect(schema.safeParse({ limit: 50, offset: 1e9 }).success).toBe(false);
  });

  it("runs independent lookups in parallel waves and reuses preloaded sync accounts for labels", async () => {
    let releaseOAuth!: () => void;
    let releaseWindows!: () => void;
    mocks.listOAuthAccountsByOwner.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseOAuth = () =>
            resolve([
              {
                accountId: OWNER,
                tokens: {
                  scope: "https://www.googleapis.com/auth/gmail.modify",
                },
              },
            ]);
        }),
    );
    mocks.readInboxTabWindows.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseWindows = () =>
            resolve({
              counts: new Map([
                ["__inbox_all__", { total: 1, unread: 1 }],
                ["important", { total: 1, unread: 1 }],
                ["other", { total: 0, unread: 0 }],
              ]),
              page: [row({ threadId: "t1" })],
              pageTotal: 1,
              previews: new Map(),
              hasUnclassified: false,
              hasLegacyClassification: false,
            });
        }),
    );

    const pending = action.run(
      { limit: 50, offset: 0, includePreviews: false },
      undefined as unknown as Parameters<typeof action.run>[1],
    );
    // Wave 1: settings and sync accounts start before OAuth lookup finishes.
    await vi.waitFor(() => {
      expect(mocks.readSettings).toHaveBeenCalledTimes(1);
      expect(mocks.readSyncAccounts).toHaveBeenCalledTimes(1);
      expect(mocks.resolveWorkspaceConnectionForApp).toHaveBeenCalledTimes(1);
    });

    releaseOAuth();
    // Wave 2: push generation and cooldown start alongside readInboxTabWindows.
    await vi.waitFor(() => {
      expect(mocks.readInboxTabWindows).toHaveBeenCalledWith(
        expect.objectContaining({ previewLimit: 0 }),
      );
      expect(mocks.readInboxPushGeneration).toHaveBeenCalledWith(OWNER, OWNER);
      expect(mocks.readGmailQuotaCooldowns).toHaveBeenCalledTimes(1);
    });
    // Labels reuse the Wave 1 sync accounts instead of querying a second time.
    expect(mocks.readCachedLabels).toHaveBeenCalledWith(
      OWNER,
      [OWNER],
      expect.arrayContaining([
        expect.objectContaining({ accountEmail: OWNER }),
      ]),
    );

    releaseWindows();
    const result = await pending;
    expect(result.items).toHaveLength(1);
    expect(result.tabPreviews).toEqual({});
    expect(result.tabs.find((t) => t.id === "important")).toMatchObject({
      total: 1,
      unread: 1,
    });
  });

  it("parses includePreviews='false' from GET query strings without coercing it to true", () => {
    const schema = action.schema;
    if (!schema) throw new Error("list-inbox-threads schema is required");
    expect(schema.parse({ includePreviews: "false" }).includePreviews).toBe(
      false,
    );
    expect(schema.parse({ includePreviews: "0" }).includePreviews).toBe(false);
    expect(schema.parse({ includePreviews: "true" }).includePreviews).toBe(
      true,
    );
  });

  it("keeps tab previews for paginated and filtered reads unless includePreviews is explicitly false", async () => {
    mocks.readInboxThreads.mockResolvedValue([
      row({ threadId: "t1", latestMessageId: "m1", latestDate: 2_000 }),
      row({ threadId: "t2", latestMessageId: "m2", latestDate: 1_000 }),
    ]);

    const paginated = await action.run(
      { tab: "__inbox_all__", limit: 1, offset: 1 },
      undefined as unknown as Parameters<typeof action.run>[1],
    );
    expect(paginated.tabPreviews.__inbox_all__).toHaveLength(2);

    const unreadOnly = await action.run(
      { tab: "__inbox_all__", limit: 50, offset: 0, unreadOnly: true },
      undefined as unknown as Parameters<typeof action.run>[1],
    );
    expect(unreadOnly.tabPreviews.__inbox_all__).toHaveLength(2);

    const explicitPreviews = await action.run(
      { tab: "__inbox_all__", limit: 1, offset: 1, includePreviews: true },
      undefined as unknown as Parameters<typeof action.run>[1],
    );
    expect(explicitPreviews.tabPreviews.__inbox_all__).toHaveLength(2);

    const skippedPreviews = await action.run(
      { tab: "__inbox_all__", limit: 50, offset: 0, includePreviews: false },
      undefined as unknown as Parameters<typeof action.run>[1],
    );
    expect(skippedPreviews.tabPreviews).toEqual({});
  });
});
