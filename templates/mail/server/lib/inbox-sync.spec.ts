import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  class SyncClaimLostError extends Error {
    constructor(accountEmail: string) {
      super(`Sync claim for ${accountEmail} was lost to another worker`);
      this.name = "SyncClaimLostError";
    }
  }
  class GmailQuotaCooldownError extends Error {
    details: { retryAfterSeconds: number };

    constructor(retryAfterSeconds: number) {
      super("Gmail quota cooldown");
      this.name = "GmailQuotaCooldownError";
      this.details = { retryAfterSeconds };
    }
  }
  return {
    listOAuthAccountsByOwner: vi.fn(),
    resolveWorkspaceConnectionForApp: vi.fn(),
    getConnectedAccountsWithErrors: vi.fn(),
    getRequestUserEmail: vi.fn(),
    readSettings: vi.fn(),
    getUserSetting: vi.fn(),
    readLocalEmails: vi.fn(),
    gmailGetProfile: vi.fn(),
    gmailGetLabel: vi.fn(),
    gmailListThreads: vi.fn(),
    gmailListHistory: vi.fn(),
    gmailListLabels: vi.fn(),
    gmailBatchGetThreads: vi.fn(),
    getClientForConnectedAccount: vi.fn(),
    invalidateHistoryCacheForAccount: vi.fn(),
    invalidateListCacheForOwner: vi.fn(),
    ensureSyncAccountRow: vi.fn(),
    claimSyncAccount: vi.fn(),
    releaseSyncAccount: vi.fn(),
    patchSyncAccount: vi.fn(),
    resetSyncAccountProgress: vi.fn(),
    readInboxPushGeneration: vi.fn(),
    upsertInboxThreadRows: vi.fn(),
    tryDeleteInboxThreadRow: vi.fn(),
    markThreadsOutOfInboxBeforeSync: vi.fn(),
    countInboxThreads: vi.fn(),
    readInboxThreadIds: vi.fn(),
    readRecentLegacyThreadIds: vi.fn(),
    trimInboxThreadRows: vi.fn(),
    purgeArchivedInboxThreadRows: vi.fn(),
    readSyncAccounts: vi.fn(),
    readInboxThreads: vi.fn(),
    readInboxTabWindows: vi.fn(),
    readCachedLabels: vi.fn(),
    withSyncClaim: vi.fn(),
    SyncClaimLostError,
    GmailQuotaCooldownError,
  };
});

vi.mock("@agent-native/core/oauth-tokens", () => ({
  listOAuthAccountsByOwner: mocks.listOAuthAccountsByOwner,
}));

vi.mock("@agent-native/core/server", () => ({
  getRequestUserEmail: mocks.getRequestUserEmail,
  buildDeepLink: () => "/inbox",
}));

vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: mocks.getUserSetting,
}));

vi.mock("@agent-native/core/workspace-connections", () => ({
  resolveWorkspaceConnectionForApp: mocks.resolveWorkspaceConnectionForApp,
}));

vi.mock("./mail-settings.js", () => ({
  readSettings: mocks.readSettings,
}));

vi.mock("./local-email-store.js", () => ({
  readLocalEmails: mocks.readLocalEmails,
}));

vi.mock("./google-api.js", () => ({
  gmailGetLabel: mocks.gmailGetLabel,
  gmailGetProfile: mocks.gmailGetProfile,
  gmailListThreads: mocks.gmailListThreads,
  gmailListHistory: mocks.gmailListHistory,
  gmailListLabels: mocks.gmailListLabels,
  gmailBatchGetThreads: mocks.gmailBatchGetThreads,
  GmailQuotaCooldownError: mocks.GmailQuotaCooldownError,
}));

vi.mock("./google-auth.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./google-auth.js")>();
  return {
    ...actual,
    getClientForConnectedAccount: mocks.getClientForConnectedAccount,
    getConnectedAccountsWithErrors: mocks.getConnectedAccountsWithErrors,
    invalidateHistoryCacheForAccount: mocks.invalidateHistoryCacheForAccount,
    invalidateListCacheForOwner: mocks.invalidateListCacheForOwner,
  };
});

vi.mock("./inbox-store.js", () => ({
  ensureSyncAccountRow: mocks.ensureSyncAccountRow,
  claimSyncAccount: mocks.claimSyncAccount,
  releaseSyncAccount: mocks.releaseSyncAccount,
  patchSyncAccount: mocks.patchSyncAccount,
  resetSyncAccountProgress: mocks.resetSyncAccountProgress,
  readInboxPushGeneration: mocks.readInboxPushGeneration,
  upsertInboxThreadRows: mocks.upsertInboxThreadRows,
  tryDeleteInboxThreadRow: mocks.tryDeleteInboxThreadRow,
  markThreadsOutOfInboxBeforeSync: mocks.markThreadsOutOfInboxBeforeSync,
  countInboxThreads: mocks.countInboxThreads,
  readInboxThreadIds: mocks.readInboxThreadIds,
  readRecentLegacyThreadIds: mocks.readRecentLegacyThreadIds,
  INBOX_THREAD_CAP: 2_000,
  trimInboxThreadRows: mocks.trimInboxThreadRows,
  purgeArchivedInboxThreadRows: mocks.purgeArchivedInboxThreadRows,
  readSyncAccounts: mocks.readSyncAccounts,
  readInboxThreads: mocks.readInboxThreads,
  readInboxTabWindows: mocks.readInboxTabWindows,
  readCachedLabels: mocks.readCachedLabels,
  readGmailQuotaCooldowns: async () => new Map<string, number>(),
  inboxRowToItem: (row: any, labelMap?: Map<string, string>) => ({
    id: row.latestMessageId ?? row.threadId,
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
    labelIds: (row.labelIds ?? []).map(
      (id: string) => labelMap?.get(id)?.toLowerCase().replace(/_/g, " ") ?? id,
    ),
    accountEmail: row.accountEmail,
    messageCount: row.messageCount ?? 1,
    unreadCount: row.unreadCount ?? 0,
    messageIds: row.messageIds ?? [],
    isAutomated: row.isAutomated,
  }),
  withSyncClaim: mocks.withSyncClaim,
  SyncClaimLostError: mocks.SyncClaimLostError,
}));

import listInboxAction from "../../actions/list-inbox-threads.js";

mocks.readInboxTabWindows.mockImplementation(async (params: any) => {
  const { inboxRowToItem } = await import("./inbox-store.js");
  const { inMemoryTabWindows } = await import("./inbox-tab-windows.fake.js");
  const rows = await mocks.readInboxThreads(params.ownerEmail, {
    accountEmails: params.accountEmails,
  });
  return inMemoryTabWindows(rows, params, (row) =>
    inboxRowToItem(row, undefined),
  );
});
import {
  ensureInboxFresh,
  resetInboxSync,
  syncInboxAccount,
  syncInbox,
} from "./inbox-sync.js";

const OWNER = "owner@example.com";
const RETRY_HOUR = 60 * 60_000;
const ACCOUNT = "acct1@example.com";

function baseRow(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    id: "owner:acct1",
    ownerEmail: OWNER,
    accountEmail: ACCOUNT,
    historyId: null,
    archiveHistoryId: null,
    fullSyncPageToken: null,
    fullSyncHistoryId: null,
    fullSyncStartedAt: null,
    fullSyncPhase: null,
    fullSyncReconcilePageToken: null,
    fullSyncReconcilePendingIds: null,
    fullSyncReconcilePasses: 0,
    fullSyncListedCount: 0,
    archivePendingIds: [],
    hydratePendingIds: [],
    degraded: { hydrate: [], verify: [], kind: null },
    corrupt: {},
    archiveHistoryPending: false,
    status: "syncing",
    lastError: null,
    lastSyncedAt: null,
    lastPushGeneration: 0,
    syncClaimId: "claim-1",
    syncClaimedAt: Date.now(),
    labels: [],
    labelsUpdatedAt: Date.now(),
    createdAt: 1,
    updatedAt: 1,
    ...overrides,
  };
}

function thread(
  id: string,
  opts: {
    from: string;
    labelIds: string[];
    internalDate?: string;
  },
) {
  return {
    id,
    historyId: "500",
    snippet: `snippet ${id}`,
    messages: [
      {
        id: `${id}-m1`,
        internalDate: opts.internalDate ?? "1700000000000",
        labelIds: opts.labelIds,
        snippet: `snippet ${id}`,
        payload: {
          headers: [
            { name: "From", value: `Sender <${opts.from}>` },
            { name: "To", value: OWNER },
            { name: "Subject", value: `Subject ${id}` },
          ],
        },
      },
    ],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  // Once-queues from an earlier test must not leak into this one.
  mocks.gmailListHistory.mockReset();
  mocks.gmailBatchGetThreads.mockReset();
  fakeRows = [];
  currentRow = baseRow();
  mocks.listOAuthAccountsByOwner.mockResolvedValue([
    { accountId: ACCOUNT, displayName: null, tokens: {} },
  ]);
  mocks.resolveWorkspaceConnectionForApp.mockResolvedValue({
    available: false,
    connection: null,
    appAccess: null,
    reason: "No available Gmail workspace connection was found for Mail.",
  });
  mocks.getRequestUserEmail.mockReturnValue(OWNER);
  mocks.readSettings.mockResolvedValue({
    combineInbox: false,
    pinnedLabels: undefined,
    savedFilters: [],
    labelAliases: {},
  });
  mocks.getUserSetting.mockResolvedValue(undefined);
  mocks.readLocalEmails.mockResolvedValue([]);
  mocks.readCachedLabels.mockResolvedValue({
    labels: [],
    labelMapByAccount: new Map([[ACCOUNT, new Map()]]),
  });
  mocks.readInboxThreads.mockImplementation(async () =>
    [...fakeRows].sort((a, b) => b.latestDate - a.latestDate),
  );
  mocks.readSyncAccounts.mockImplementation(async () => [currentRow]);
  mocks.getConnectedAccountsWithErrors.mockResolvedValue({
    accounts: [ACCOUNT],
    errors: [],
  });
  mocks.getClientForConnectedAccount.mockResolvedValue({
    accessToken: "tok",
    email: ACCOUNT,
  });
  mocks.claimSyncAccount.mockImplementation(async () => ({
    claimId: "claim-1",
    row: { ...currentRow, status: "syncing", syncClaimId: "claim-1" },
  }));
  mocks.ensureSyncAccountRow.mockImplementation(async () => currentRow);
  mocks.patchSyncAccount.mockImplementation(async (_owner, _account, patch) => {
    currentRow = { ...currentRow, ...patch };
    return true;
  });
  mocks.releaseSyncAccount.mockImplementation(
    async (_owner, _account, _claimId, status) => {
      currentRow = { ...currentRow, status, syncClaimId: null };
    },
  );
  mocks.upsertInboxThreadRows.mockResolvedValue(undefined);
  mocks.tryDeleteInboxThreadRow.mockResolvedValue("removed");
  mocks.markThreadsOutOfInboxBeforeSync.mockResolvedValue(undefined);
  mocks.resetSyncAccountProgress.mockResolvedValue(true);
  mocks.readInboxPushGeneration.mockResolvedValue(0);
  mocks.readRecentLegacyThreadIds.mockResolvedValue([]);
  mocks.gmailListLabels.mockImplementation(async () => ({
    labels: [
      {
        id: "INBOX",
        name: "INBOX",
      },
    ],
  }));
  mocks.gmailGetLabel.mockImplementation(async () => ({
    id: "INBOX",
    name: "INBOX",
    threadsTotal: fakeRows.length,
    threadsUnread: 0,
  }));
  mocks.gmailListHistory.mockResolvedValue({
    history: [],
    historyId: "9000",
  });
  mocks.withSyncClaim.mockImplementation(
    async (_owner, _account, _claimId, write) => write({}),
  );
  mocks.countInboxThreads.mockImplementation(async () => fakeRows.length);
  mocks.trimInboxThreadRows.mockResolvedValue(0);
  mocks.purgeArchivedInboxThreadRows.mockResolvedValue(0);
  mocks.readInboxThreadIds.mockImplementation(
    async (_owner, _account, threadIds: string[]) =>
      new Set(
        fakeRows
          .filter((row) => threadIds.includes(row.threadId))
          .map((row) => row.threadId),
      ),
  );
});

let currentRow: any;
let fakeRows: any[] = [];

// A sync step runs two history streams: the inbox stream (labelId INBOX) and
// the archive stream (label removals only). Tests script the inbox stream
// with these pages in order; the archive stream gets an empty page.
function routeHistory(...inboxPages: unknown[]) {
  let index = 0;
  mocks.gmailListHistory.mockImplementation(
    async (_token: string, params: { labelId?: string }) => {
      if (params.labelId !== "INBOX") return { history: [] };
      const page = inboxPages[Math.min(index, inboxPages.length - 1)];
      index += 1;
      if (page instanceof Error) throw page;
      return page;
    },
  );
}

describe("syncInboxAccount — full sync", () => {
  it("reclassifies older cached rows only when explicitly requested", async () => {
    currentRow = baseRow({ historyId: "9000", status: "idle" });
    mocks.readRecentLegacyThreadIds.mockResolvedValue(["older-legacy"]);
    mocks.gmailBatchGetThreads.mockResolvedValue([
      {
        id: "older-legacy",
        data: thread("older-legacy", {
          from: "sender@example.test",
          labelIds: ["INBOX", "CATEGORY_PERSONAL"],
        }),
      },
    ]);
    await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      connectedAccountEmails: [ACCOUNT],
      loadOlder: true,
    });
    expect(mocks.readRecentLegacyThreadIds).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      true,
    );
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalledWith(
      [
        expect.objectContaining({
          threadId: "older-legacy",
          isAutomated: false,
        }),
      ],
      expect.anything(),
    );
  });
  it("reclassifies recent legacy rows in a bounded background batch", async () => {
    currentRow = baseRow({ historyId: "9000", status: "idle" });
    mocks.readRecentLegacyThreadIds.mockResolvedValue(["legacy"]);
    mocks.gmailBatchGetThreads.mockResolvedValue([
      {
        id: "legacy",
        data: thread("legacy", {
          from: "sender@example.test",
          labelIds: ["INBOX", "CATEGORY_PERSONAL"],
        }),
      },
    ]);
    await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      connectedAccountEmails: [ACCOUNT],
    });
    expect(mocks.gmailBatchGetThreads).toHaveBeenCalledWith(
      "tok",
      ["legacy"],
      "metadata",
      expect.any(Array),
      "incremental",
    );
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalledWith(
      [expect.objectContaining({ threadId: "legacy", isAutomated: false })],
      expect.anything(),
    );
  });
  it("does not classify inbox mail from an archived message's category", async () => {
    currentRow = baseRow();
    const message = thread("mixed", {
      from: "sender@example.test",
      labelIds: ["CATEGORY_PERSONAL"],
      internalDate: "100",
    });
    const current = thread("mixed", {
      from: "sender@example.test",
      labelIds: ["INBOX"],
      internalDate: "200",
    });
    message.messages.push(...current.messages);
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "9000" });
    mocks.gmailListThreads.mockResolvedValue({ threads: [{ id: "mixed" }] });
    mocks.gmailBatchGetThreads.mockResolvedValue([
      { id: "mixed", data: message },
    ]);
    await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      connectedAccountEmails: [ACCOUNT],
    });
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalledWith(
      [expect.objectContaining({ threadId: "mixed", isAutomated: null })],
      expect.anything(),
    );
  });
  it("builds the conversation row from every message, not only the latest", async () => {
    currentRow = baseRow();
    const conversation = thread("pitch", {
      from: "sender@example.test",
      labelIds: ["INBOX", "Label_pitch", "STARRED"],
      internalDate: "100",
    });
    const reply = thread("reply", {
      from: "sender@example.test",
      labelIds: ["INBOX", "UNREAD"],
      internalDate: "200",
    });
    conversation.messages.push(...reply.messages);
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "9000" });
    mocks.gmailListThreads.mockResolvedValue({ threads: [{ id: "pitch" }] });
    mocks.gmailBatchGetThreads.mockResolvedValue([
      { id: "pitch", data: conversation },
    ]);
    await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      connectedAccountEmails: [ACCOUNT],
    });
    const rows = mocks.upsertInboxThreadRows.mock.calls.flatMap(
      ([upserted]) => upserted,
    );
    expect(rows).toEqual([
      expect.objectContaining({
        threadId: "pitch",
        latestMessageId: "reply-m1",
        labelIds: expect.arrayContaining(["Label_pitch", "STARRED", "UNREAD"]),
        isStarred: true,
        isUnread: true,
        messageCount: 2,
      }),
    ]);
  });
  it("classifies a self-addressed inbox conversation as personal", async () => {
    currentRow = baseRow();
    const message = thread("self", { from: ACCOUNT, labelIds: ["INBOX"] });
    const recipient = message.messages
      .find((candidate) => candidate.id === "self-m1")
      ?.payload.headers.find((header) => header.name === "To");
    if (!recipient) throw new Error("Missing recipient fixture");
    recipient.value = ACCOUNT;
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "9000" });
    mocks.gmailListThreads.mockResolvedValue({ threads: [{ id: "self" }] });
    mocks.gmailBatchGetThreads.mockResolvedValue([
      { id: "self", data: message },
    ]);
    await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      connectedAccountEmails: [ACCOUNT],
    });
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalledWith(
      [expect.objectContaining({ threadId: "self", isAutomated: false })],
      expect.anything(),
    );
  });
  it("does not walk older inbox pages during a normal refresh", async () => {
    currentRow = baseRow({
      historyId: "9000",
      fullSyncPageToken: "older-page",
      fullSyncHistoryId: "9000",
      fullSyncStartedAt: Date.now(),
      fullSyncListedCount: 74,
    });
    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5000 });
    expect(mocks.gmailListThreads).not.toHaveBeenCalled();
    expect(currentRow.fullSyncPageToken).toBe("older-page");
  });
  it("returns quota cooldown as an initial status with its exact retry delay", async () => {
    currentRow = baseRow({ labels: null, labelsUpdatedAt: null });
    mocks.gmailGetProfile.mockRejectedValue(
      new mocks.GmailQuotaCooldownError(17),
    );

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 1_800 });

    expect(result).toMatchObject({
      state: "initial",
      changed: false,
      retryAfterSeconds: 17,
    });
    expect(mocks.releaseSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "claim-1",
      "idle",
    );
    expect(mocks.patchSyncAccount).not.toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({ status: "error" }),
      expect.anything(),
    );
  });

  const unauthorized = () =>
    Object.assign(
      new Error(
        "Google API error (401): Request had invalid authentication credentials.",
      ),
      { status: 401 },
    );

  it("refreshes the token on a Gmail 401 and keeps syncing when the fresh token works", async () => {
    currentRow = baseRow({ historyId: "1000", lastError: null });
    mocks.gmailListHistory.mockRejectedValueOnce(unauthorized());

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.getClientForConnectedAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      { forceRefresh: true },
    );
    expect(mocks.gmailListHistory).toHaveBeenCalledTimes(4);
    expect(result.state).not.toBe("needs_reauth");
    expect(result.state).not.toBe("error");
    expect(currentRow.status).not.toBe("needs_reauth");
  });

  it("never marks needs_reauth after 401s across syncs while the refresh itself keeps failing transiently", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockRejectedValue(unauthorized());
    mocks.getClientForConnectedAccount.mockImplementation(
      async (_owner: string, _account: string, options?: unknown) => {
        if ((options as { forceRefresh?: boolean } | undefined)?.forceRefresh) {
          throw Object.assign(new Error("oauth2.googleapis.com timed out"), {
            retryable: true,
          });
        }
        return { accessToken: "tok", email: ACCOUNT };
      },
    );

    for (let attempt = 0; attempt < 3; attempt += 1) {
      const result = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
      });
      expect(result.state).toBe("error");
      expect(currentRow.status).toBe("error");
    }
  });

  it("marks needs_reauth when Google refuses the refresh for good", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockRejectedValue(unauthorized());
    mocks.getClientForConnectedAccount.mockImplementation(
      async (_owner: string, _account: string, options?: unknown) => {
        if ((options as { forceRefresh?: boolean } | undefined)?.forceRefresh) {
          throw new Error("invalid_grant: Token has been expired or revoked.");
        }
        return { accessToken: "tok", email: ACCOUNT };
      },
    );

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("needs_reauth");
    expect(currentRow.status).toBe("needs_reauth");
  });

  it("marks needs_reauth when the freshly refreshed token is rejected too, then stops syncing it", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockRejectedValue(unauthorized());

    const second = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(second.state).toBe("needs_reauth");
    expect(currentRow.status).toBe("needs_reauth");
    expect(mocks.getClientForConnectedAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      { forceRefresh: true },
    );
    expect(mocks.gmailListHistory).toHaveBeenCalledTimes(4);

    // Polling again does not claim the account or reach Gmail.
    mocks.claimSyncAccount.mockClear();
    mocks.getClientForConnectedAccount.mockClear();
    const third = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(third).toMatchObject({
      accountEmail: ACCOUNT,
      state: "needs_reauth",
      error: expect.stringContaining("401"),
    });
    expect(mocks.claimSyncAccount).not.toHaveBeenCalled();
    expect(mocks.getClientForConnectedAccount).not.toHaveBeenCalled();
    expect(mocks.gmailListHistory).toHaveBeenCalledTimes(4);

    const viaSync = await syncInbox(OWNER);
    expect(viaSync.accounts).toEqual([
      expect.objectContaining({ accountEmail: ACCOUNT, state: "needs_reauth" }),
    ]);
    expect(mocks.gmailListHistory).toHaveBeenCalledTimes(4);
  });

  it("walks 2 pages, exhausting the budget after page 1, then resumes on the next call", async () => {
    currentRow = baseRow();
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "9000" });

    mocks.gmailListThreads.mockImplementationOnce(async () => {
      vi.spyOn(Date, "now").mockReturnValue(Date.now() + 10_000);
      return { threads: [{ id: "t1" }, { id: "t2" }], nextPageToken: "page2" };
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX", "UNREAD"] }),
      },
      {
        id: "t2",
        data: thread("t2", { from: "b@ex.com", labelIds: ["INBOX"] }),
      },
    ]);

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 50 });

    expect(first.state).toBe("initial");
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalledTimes(1);
    expect(mocks.upsertInboxThreadRows.mock.calls[0][0]).toHaveLength(2);
    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({ fullSyncPageToken: "page2" }),
      { claimId: "claim-1" },
    );
    expect(mocks.gmailListThreads).toHaveBeenCalledTimes(1);
    expect(mocks.markThreadsOutOfInboxBeforeSync).not.toHaveBeenCalled();

    vi.restoreAllMocks();

    currentRow = baseRow({
      fullSyncHistoryId: "9000",
      fullSyncStartedAt: 123,
      fullSyncPageToken: "page2",
    });
    mocks.gmailListThreads.mockResolvedValueOnce({
      threads: [{ id: "t3" }],
      nextPageToken: undefined,
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t3",
        data: thread("t3", { from: "c@ex.com", labelIds: ["INBOX"] }),
      },
    ]);

    const second = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(second.state).toBe("ready");
    expect(mocks.gmailListThreads).toHaveBeenCalledWith(
      "tok",
      expect.objectContaining({ pageToken: "page2", maxResults: 24 }),
      "interactive",
    );
    expect(mocks.markThreadsOutOfInboxBeforeSync).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      123,
      expect.anything(),
    );
    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({ historyId: "9000", fullSyncPageToken: null }),
      { claimId: "claim-1" },
    );
  });

  it("finishes a normal backfill when the fresh Gmail inbox count matches local", async () => {
    currentRow = baseRow({
      historyId: "8000",
      fullSyncPageToken: "last-page",
      fullSyncHistoryId: "8000",
      fullSyncStartedAt: 123,
      labelsUpdatedAt: Date.now(),
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "9000",
    });
    mocks.gmailListThreads.mockResolvedValue({ threads: [] });
    mocks.countInboxThreads.mockResolvedValue(0);
    mocks.gmailListLabels.mockResolvedValue({
      labels: [{ id: "INBOX", name: "INBOX" }],
    });

    const result = await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      loadOlder: true,
    });

    expect(result).toMatchObject({ state: "ready", changed: true });
    expect(result.backfillPending).toBeUndefined();
    expect(mocks.markThreadsOutOfInboxBeforeSync).toHaveBeenCalledTimes(1);
    expect(mocks.readInboxThreadIds).not.toHaveBeenCalled();
    expect(mocks.gmailGetLabel).toHaveBeenCalledWith(
      "tok",
      "INBOX",
      "backfill",
    );
    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({
        fullSyncPhase: null,
        fullSyncReconcilePageToken: null,
        fullSyncReconcilePendingIds: null,
        fullSyncReconcilePasses: 0,
      }),
      { claimId: "claim-1" },
    );
  });

  it("reconciles a Gmail count mismatch by hydrating only missing inbox threads", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-28T12:00:00.000Z"));
    currentRow = baseRow({
      historyId: "8000",
      fullSyncPageToken: "last-page",
      fullSyncHistoryId: "8000",
      fullSyncStartedAt: 123,
      labelsUpdatedAt: Date.now(),
    });
    fakeRows = [];
    let gmailInboxTotal = 1;
    mocks.upsertInboxThreadRows.mockImplementation(async (rows: any[]) => {
      fakeRows.push(...rows);
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "9000",
    });
    mocks.gmailListThreads
      .mockResolvedValueOnce({ threads: [] })
      .mockResolvedValueOnce({
        threads: [{ id: "t1" }],
        nextPageToken: undefined,
      });
    mocks.gmailListLabels.mockImplementation(async () => ({
      labels: [
        {
          id: "INBOX",
          name: "INBOX",
        },
      ],
    }));
    mocks.gmailGetLabel.mockImplementation(async () => ({
      id: "INBOX",
      name: "INBOX",
      threadsTotal: gmailInboxTotal,
      threadsUnread: 0,
    }));
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
      },
    ]);

    try {
      const mismatch = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });

      expect(mismatch).toMatchObject({
        state: "ready",
        backfillPending: true,
        changed: true,
      });
      expect(currentRow).toMatchObject({
        fullSyncPhase: "reconcile",
        fullSyncReconcilePageToken: "",
        fullSyncReconcilePasses: 1,
      });
      expect(mocks.markThreadsOutOfInboxBeforeSync).toHaveBeenCalledTimes(1);

      const reconciled = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });

      expect(mocks.gmailListThreads).toHaveBeenNthCalledWith(
        2,
        "tok",
        expect.objectContaining({
          q: "in:inbox",
          maxResults: 500,
          pageToken: undefined,
        }),
        "backfill",
      );
      expect(mocks.readInboxThreadIds).toHaveBeenCalledWith(OWNER, ACCOUNT, [
        "t1",
      ]);
      expect(mocks.gmailBatchGetThreads).toHaveBeenCalledWith(
        "tok",
        ["t1"],
        "metadata",
        expect.any(Array),
        "backfill",
      );
      expect(reconciled).toMatchObject({ state: "ready", changed: true });
      expect(reconciled.backfillPending).toBeUndefined();
      expect(currentRow.fullSyncPhase).toBeNull();
      expect(fakeRows.map((row) => row.threadId)).toEqual(["t1"]);
      expect(mocks.markThreadsOutOfInboxBeforeSync).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("continues bounded reconciliation while incremental sync reports changes", async () => {
    currentRow = baseRow({
      historyId: "8000",
      fullSyncPhase: "reconcile",
      fullSyncReconcilePageToken: "",
      fullSyncReconcilePendingIds: [],
      fullSyncReconcilePasses: 1,
      labelsUpdatedAt: Date.now(),
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [
        {
          id: "8001",
          messagesAdded: [
            {
              message: {
                id: "incremental-message",
                threadId: "incremental-thread",
              },
            },
          ],
        },
      ],
      historyId: "8001",
    });
    mocks.gmailListThreads.mockResolvedValue({
      threads: [{ id: "reconciliation-thread" }],
    });
    mocks.upsertInboxThreadRows.mockImplementation(async (rows: any[]) => {
      fakeRows.push(...rows);
    });
    mocks.gmailBatchGetThreads.mockImplementation(async (_token, ids) =>
      ids.map((id: string) => ({
        id,
        data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
      })),
    );

    const result = await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      loadOlder: true,
    });

    expect(mocks.gmailListThreads).toHaveBeenCalledWith(
      "tok",
      expect.objectContaining({ q: "in:inbox" }),
      "backfill",
    );
    expect(mocks.gmailBatchGetThreads.mock.calls.map(([, ids]) => ids)).toEqual(
      [["incremental-thread"], ["reconciliation-thread"]],
    );
    expect(result).toMatchObject({ state: "ready", changed: true });
    expect(result.backfillPending).toBeUndefined();
    expect(currentRow.fullSyncPhase).toBeNull();
    expect(fakeRows.map((row) => row.threadId)).toEqual([
      "incremental-thread",
      "reconciliation-thread",
    ]);
  });

  it("ends repeated permanent count mismatches without leaving sync in error", async () => {
    currentRow = baseRow({
      historyId: "8000",
      fullSyncPageToken: "last-page",
      fullSyncHistoryId: "8000",
      fullSyncStartedAt: 123,
      labelsUpdatedAt: Date.now(),
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "9000",
    });
    mocks.gmailListThreads.mockResolvedValue({ threads: [] });
    mocks.gmailListLabels.mockResolvedValue({
      labels: [{ id: "INBOX", name: "INBOX" }],
    });
    mocks.gmailGetLabel.mockResolvedValue({
      id: "INBOX",
      name: "INBOX",
      threadsTotal: 1,
      threadsUnread: 0,
    });
    mocks.countInboxThreads.mockResolvedValue(0);
    const diagnostic = vi.spyOn(console, "warn").mockImplementation(() => {});

    try {
      await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });
      await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });
      const exhausted = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });

      expect(exhausted).toMatchObject({
        state: "ready",
        changed: true,
      });
      expect(exhausted.backfillPending).toBeUndefined();
      expect(currentRow).toMatchObject({
        fullSyncPhase: null,
        fullSyncReconcilePageToken: null,
        fullSyncReconcilePendingIds: null,
        fullSyncReconcilePasses: 0,
        lastError: null,
      });
      expect(diagnostic).toHaveBeenCalledWith(
        "[inbox-sync] Inbox reconciliation ended with count mismatch",
        {
          accountEmail: ACCOUNT,
          localInboxTotal: 0,
          gmailInboxTotal: 1,
        },
      );

      const threadListCalls = mocks.gmailListThreads.mock.calls.length;
      const labelListCalls = mocks.gmailListLabels.mock.calls.length;
      const nextPoll = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });

      expect(nextPoll.state).toBe("ready");
      expect(mocks.gmailListThreads).toHaveBeenCalledTimes(threadListCalls);
      expect(mocks.gmailListLabels).toHaveBeenCalledTimes(labelListCalls);
    } finally {
      diagnostic.mockRestore();
    }
  });

  it("aborts a lost claim before the page upsert without writing the page's rows", async () => {
    currentRow = baseRow();
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "9000" });
    mocks.gmailListThreads.mockResolvedValue({
      threads: [{ id: "t1" }],
      nextPageToken: undefined,
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
      },
    ]);
    mocks.withSyncClaim.mockRejectedValueOnce(
      new mocks.SyncClaimLostError(ACCOUNT),
    );

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("initial");
    expect(mocks.upsertInboxThreadRows).not.toHaveBeenCalled();
    expect(mocks.markThreadsOutOfInboxBeforeSync).not.toHaveBeenCalled();
  });

  it("progressively syncs a 10k-thread mailbox with a visible first chunk and bounded eager reads", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-09-28T12:00:00.000Z"));
    currentRow = baseRow({ labels: null, labelsUpdatedAt: null });
    fakeRows = [];
    mocks.upsertInboxThreadRows.mockImplementation(async (rows: any[]) => {
      fakeRows.push(...rows);
    });
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "9000" });
    mocks.gmailListThreads.mockImplementation(
      async (_token: string, params: any, _lane: string) => {
        const start = params.pageToken ? Number(params.pageToken) : 0;
        const size = params.maxResults;
        const end = Math.min(start + size, 10_000);
        return {
          threads: Array.from({ length: end - start }, (_, index) => ({
            id: `t${10_000 - start - index}`,
          })),
          nextPageToken: end < 10_000 ? String(end) : undefined,
        };
      },
    );
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, ids: string[]) =>
        ids.map((id) => ({
          id,
          data: thread(id, {
            from: "sender@example.com",
            labelIds: ["INBOX"],
            internalDate: String(Number(id.slice(1))),
          }),
        })),
    );
    mocks.gmailListLabels.mockResolvedValue({
      labels: [
        {
          id: "INBOX",
          name: "INBOX",
          threadsTotal: 10_000,
          threadsUnread: 0,
        },
      ],
    });

    try {
      const firstStep = await syncInbox(OWNER, { budgetMs: 1_800 });

      expect(firstStep.accounts[0]).toMatchObject({
        state: "initial",
        changed: true,
        backfillPending: true,
      });
      expect(mocks.gmailGetProfile).toHaveBeenCalledWith("tok", "interactive");
      expect(mocks.gmailListLabels).not.toHaveBeenCalled();
      expect(mocks.gmailListThreads).toHaveBeenNthCalledWith(
        1,
        "tok",
        expect.objectContaining({ maxResults: 50, q: "in:inbox" }),
        "interactive",
      );
      expect(mocks.gmailBatchGetThreads.mock.calls[0][1]).toHaveLength(50);
      expect(mocks.gmailBatchGetThreads.mock.calls[0][4]).toBe("interactive");

      const firstRead = await listInboxAction.run(
        { limit: 50, offset: 0 } as any,
        undefined as any,
      );
      expect(firstRead.items).toHaveLength(50);
      expect(firstRead.items[0].threadId).toBe("t10000");
      expect(firstRead.items[49].threadId).toBe("t9951");
      expect(firstRead.tabPreviews.__inbox_all__).toHaveLength(50);
      expect(
        firstRead.tabs.find((tab) => tab.id === "__inbox_all__"),
      ).toMatchObject({ total: 50, totalIsLowerBound: true });

      const eagerCompletion = await syncInbox(OWNER, { budgetMs: 1_800 });
      expect(eagerCompletion.accounts[0]).toMatchObject({
        state: "ready",
        changed: true,
        backfillPending: true,
      });
      expect(currentRow.historyId).toBe("9000");
      expect(mocks.gmailListThreads).toHaveBeenNthCalledWith(
        2,
        "tok",
        expect.objectContaining({ maxResults: 24, pageToken: "50" }),
        "interactive",
      );

      const afterEager = await listInboxAction.run(
        { limit: 50, offset: 0 } as any,
        undefined as any,
      );
      expect(afterEager.syncing).toBe(false);
      expect(
        afterEager.tabs.find((tab) => tab.id === "__inbox_all__"),
      ).toMatchObject({ total: 74, totalIsLowerBound: true });

      const firstBackfillStep = await syncInbox(OWNER, {
        budgetMs: 1_800,
        loadOlder: true,
      });
      expect(firstBackfillStep.accounts[0]).toMatchObject({
        state: "ready",
        changed: true,
        backfillPending: true,
      });
      expect(mocks.gmailListThreads).toHaveBeenNthCalledWith(
        3,
        "tok",
        expect.objectContaining({ maxResults: 49, pageToken: "74" }),
        "backfill",
      );

      const backfillStep = await syncInbox(OWNER, {
        budgetMs: 1_800,
        loadOlder: true,
      });
      expect(backfillStep.accounts[0]).toMatchObject({
        state: "ready",
        changed: true,
        backfillPending: true,
      });
      expect(mocks.gmailListThreads).toHaveBeenNthCalledWith(
        4,
        "tok",
        expect.objectContaining({ maxResults: 49, pageToken: "123" }),
        "backfill",
      );
      const afterBackfill = await listInboxAction.run(
        { limit: 50, offset: 0 } as any,
        undefined as any,
      );
      expect(afterBackfill.items.map((item) => item.threadId)).toEqual(
        firstRead.items.map((item) => item.threadId),
      );
      expect(
        afterBackfill.tabs.find((tab) => tab.id === "__inbox_all__"),
      ).toMatchObject({ total: 172, totalIsLowerBound: true });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("syncInboxAccount — incremental sync", () => {
  it("leaves the history cursors alone when a backfill step follows the incremental step", async () => {
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      fullSyncPageToken: "page-1",
      fullSyncHistoryId: "9000",
      fullSyncStartedAt: 123,
      fullSyncListedCount: 5,
    });
    routeHistory({ history: [], historyId: "1010" });
    mocks.gmailListHistory.mockImplementation(async () => ({
      history: [],
      historyId: "1010",
    }));
    // The last backfill page: no next token, so the step completes the walk.
    mocks.gmailListThreads.mockResolvedValueOnce({ threads: [] });

    await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      loadOlder: true,
    });

    expect(currentRow.fullSyncPageToken).toBeNull();
    expect(currentRow.historyId).toBe("1010");
    expect(currentRow.archiveHistoryId).toBe("1010");
  });

  it("advances one backfill page when every incremental step has new mail", async () => {
    currentRow = baseRow({
      historyId: "1000",
      fullSyncPageToken: "page-1",
      fullSyncHistoryId: "9000",
      fullSyncStartedAt: 123,
    });
    routeHistory(
      {
        history: [
          {
            id: "1001",
            messagesAdded: [{ message: { id: "new-1-m1", threadId: "new-1" } }],
          },
        ],
        nextPageToken: "history-page-2",
        historyId: "1002",
      },
      {
        history: [
          {
            id: "1003",
            messagesAdded: [{ message: { id: "new-2-m1", threadId: "new-2" } }],
          },
        ],
        nextPageToken: "history-page-3",
        historyId: "1004",
      },
    );
    mocks.gmailListThreads
      .mockResolvedValueOnce({
        threads: [{ id: "old-1" }],
        nextPageToken: "page-2",
      })
      .mockResolvedValueOnce({
        threads: [{ id: "old-2" }],
        nextPageToken: "page-3",
      });
    for (const id of ["new-1", "old-1", "new-2", "old-2"]) {
      mocks.gmailBatchGetThreads.mockResolvedValueOnce([
        {
          id,
          data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
        },
      ]);
    }

    const first = await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      loadOlder: true,
    });
    const second = await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      loadOlder: true,
    });

    expect(first).toMatchObject({
      state: "initial",
      changed: true,
      backfillPending: true,
    });
    expect(second).toMatchObject({
      state: "initial",
      changed: true,
      backfillPending: true,
    });
    expect(mocks.gmailListThreads.mock.calls.map((call) => call[1])).toEqual([
      expect.objectContaining({ pageToken: "page-1", maxResults: 49 }),
      expect.objectContaining({ pageToken: "page-2", maxResults: 49 }),
    ]);
    expect(
      mocks.gmailBatchGetThreads.mock.calls.map((call) => call[4]),
    ).toEqual(["incremental", "backfill", "incremental", "backfill"]);
    expect(currentRow.fullSyncPageToken).toBe("page-3");
  });

  it("flips in_inbox to 0 when history reports a removed INBOX label", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockResolvedValue({
      history: [
        {
          labelsRemoved: [
            { labelIds: ["INBOX"], message: { id: "t1-m1", threadId: "t1" } },
          ],
        },
      ],
      historyId: "1005",
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: thread("t1", { from: "a@ex.com", labelIds: ["UNREAD"] }),
      },
    ]);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("ready");
    expect(mocks.invalidateHistoryCacheForAccount).toHaveBeenCalledWith(
      ACCOUNT,
    );
    expect(
      mocks.invalidateHistoryCacheForAccount.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.releaseSyncAccount.mock.invocationCallOrder[0]);
    expect(
      mocks.invalidateListCacheForOwner.mock.invocationCallOrder[0],
    ).toBeLessThan(mocks.releaseSyncAccount.mock.invocationCallOrder[0]);
    const upserted = mocks.upsertInboxThreadRows.mock.calls[0][0];
    expect(upserted).toHaveLength(1);
    expect(upserted[0].inInbox).toBe(false);
    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({ historyId: "1005" }),
      { claimId: "claim-1" },
    );
  });

  it("does not invalidate the history cache after an empty incremental sync", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1000",
    });

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("ready");
    expect(mocks.invalidateHistoryCacheForAccount).not.toHaveBeenCalled();
    expect(mocks.invalidateListCacheForOwner).toHaveBeenCalledWith(OWNER);
  });

  it("stamps upserts at the start of each Gmail read", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockResolvedValue({
      history: [
        {
          messagesAdded: [{ message: { id: "t1-m1", threadId: "t1" } }],
        },
      ],
      historyId: "1005",
    });

    let batchCalledAt = 0;
    let releaseBatch!: () => void;
    const batchReleased = new Promise<void>((resolve) => {
      releaseBatch = resolve;
    });
    mocks.gmailBatchGetThreads.mockImplementationOnce(async () => {
      batchCalledAt = Date.now();
      await batchReleased;
      return [
        {
          id: "t1",
          data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
        },
      ];
    });

    const syncPromise = syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    await vi.waitFor(() => expect(batchCalledAt).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 20));
    releaseBatch();
    await syncPromise;

    const upserted = mocks.upsertInboxThreadRows.mock.calls[0][0];
    expect(upserted[0].syncedAt).toBeLessThanOrEqual(batchCalledAt);
  });

  it("fences deletions to the start of each Gmail read", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockResolvedValue({
      history: [
        {
          messagesDeleted: [{ message: { id: "t1-m1", threadId: "t1" } }],
        },
      ],
      historyId: "1005",
    });

    let batchCalledAt = 0;
    let releaseBatch!: () => void;
    const batchReleased = new Promise<void>((resolve) => {
      releaseBatch = resolve;
    });
    mocks.gmailBatchGetThreads.mockImplementationOnce(async () => {
      batchCalledAt = Date.now();
      await batchReleased;
      return [{ id: "t1", error: "HTTP 404: not found" }];
    });

    const syncPromise = syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    await vi.waitFor(() => expect(batchCalledAt).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 20));
    releaseBatch();
    await syncPromise;

    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "t1",
      expect.any(Number),
      expect.anything(),
    );
    expect(mocks.tryDeleteInboxThreadRow.mock.calls[0][3]).toBeLessThanOrEqual(
      batchCalledAt,
    );
  });

  it("advances one history page per bounded call and adopts the mailbox historyId once caught up", async () => {
    currentRow = baseRow({ historyId: "1000" });
    routeHistory(
      {
        history: [
          {
            id: "1001",
            messagesAdded: [{ message: { id: "t1-m1", threadId: "t1" } }],
          },
        ],
        nextPageToken: "p2",
        historyId: "1010",
      },
      {
        history: [
          {
            id: "1007",
            messagesAdded: [{ message: { id: "t2-m1", threadId: "t2" } }],
          },
        ],
        historyId: "1010",
      },
    );
    mocks.gmailBatchGetThreads
      .mockResolvedValueOnce([
        {
          id: "t1",
          data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
        },
      ])
      .mockResolvedValueOnce([
        {
          id: "t2",
          data: thread("t2", { from: "b@ex.com", labelIds: ["INBOX"] }),
        },
      ]);

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(first.state).toBe("initial");
    expect(mocks.gmailListHistory).toHaveBeenCalledTimes(2);
    expect(currentRow.historyId).toBe("1001");

    const second = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(second.state).toBe("ready");
    expect(mocks.gmailListHistory).toHaveBeenCalledTimes(4);
    expect(mocks.gmailListHistory.mock.calls[0][1]).toEqual(
      expect.objectContaining({ startHistoryId: "1000", maxResults: 50 }),
    );
    expect(mocks.gmailListHistory.mock.calls[2][1]).toEqual(
      expect.objectContaining({ startHistoryId: "1001", maxResults: 50 }),
    );
    const watermarks = mocks.patchSyncAccount.mock.calls
      .map((call) => call[2].historyId)
      .filter(Boolean);
    expect(watermarks).toEqual(["1001", "1010"]);
  });

  it("recovers from a 404 on history.list with a fresh full sync", async () => {
    currentRow = baseRow({
      historyId: "stale-1",
      fullSyncPageToken: "old-page",
      fullSyncHistoryId: "old-history",
      fullSyncStartedAt: 123,
    });
    mocks.gmailListHistory.mockRejectedValue(
      new Error("Google API error (404): Requested entity was not found."),
    );
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "2000" });
    mocks.gmailListThreads.mockResolvedValue({
      threads: [],
      nextPageToken: undefined,
    });

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.resetSyncAccountProgress).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      {
        claimId: "claim-1",
      },
    );
    expect(result.state).toBe("ready");
    expect(mocks.gmailListThreads).toHaveBeenCalledTimes(1);
    expect(mocks.gmailListThreads).toHaveBeenCalledWith(
      "tok",
      expect.objectContaining({ maxResults: 50, pageToken: undefined }),
      "interactive",
    );
    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({ historyId: "2000" }),
      { claimId: "claim-1" },
    );
  });

  it("stops the sync step and reports a non-fatal status when the claim is lost mid-sync", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockResolvedValue({
      history: [
        {
          id: "1001",
          messagesAdded: [{ message: { id: "t1-m1", threadId: "t1" } }],
        },
      ],
      historyId: "1010",
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
      },
    ]);
    mocks.patchSyncAccount.mockResolvedValue(false);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("initial");
    expect(mocks.patchSyncAccount).not.toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({ status: "error" }),
      expect.anything(),
    );
    expect(mocks.releaseSyncAccount).not.toHaveBeenCalled();
  });

  it("keeps a committed page when the next bounded history step fails", async () => {
    currentRow = baseRow({ historyId: "1000" });
    routeHistory(
      {
        history: [
          {
            id: "1001",
            messagesAdded: [{ message: { id: "t1-m1", threadId: "t1" } }],
          },
        ],
        historyId: "1005",
        nextPageToken: "page-2",
      },
      new Error("history timeout"),
    );
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
      },
    ]);

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(first.state).toBe("initial");
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalledTimes(1);

    const second = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(second.state).toBe("error");
    expect(mocks.invalidateHistoryCacheForAccount).toHaveBeenCalledWith(
      ACCOUNT,
    );
    expect(mocks.invalidateListCacheForOwner).toHaveBeenCalledWith(OWNER);
  });
});

describe("syncInboxAccount — inbox cap and archived rows", () => {
  it("stops the full walk at the cap, skips reconcile, and trims in-inbox overflow", async () => {
    currentRow = baseRow({
      historyId: null,
      fullSyncHistoryId: "9000",
      fullSyncStartedAt: Date.now() - 1_000,
      fullSyncPageToken: "1990",
      fullSyncListedCount: 1_990,
      labels: null,
      labelsUpdatedAt: null,
    });
    mocks.gmailListThreads.mockResolvedValue({
      threads: Array.from({ length: 10 }, (_, index) => ({
        id: `t${index}`,
      })),
      nextPageToken: "2000",
    });
    mocks.gmailBatchGetThreads.mockResolvedValue([]);

    const result = await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      loadOlder: true,
    });

    expect(mocks.gmailListThreads).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ maxResults: 10, pageToken: "1990" }),
      "interactive",
    );
    expect(mocks.gmailListLabels).not.toHaveBeenCalled();
    expect(result.state).toBe("ready");
    expect(mocks.trimInboxThreadRows).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      2_000,
      expect.anything(),
    );
    expect(mocks.patchSyncAccount).toHaveBeenLastCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({
        fullSyncPageToken: null,
        fullSyncPhase: null,
        fullSyncListedCount: 0,
      }),
      { claimId: "claim-1" },
    );
    const patches = mocks.patchSyncAccount.mock.calls.map(
      ([, , patch]) => patch,
    );
    expect(patches.some((patch) => patch.fullSyncPhase === "reconcile")).toBe(
      false,
    );
  });

  function archiveStream(
    threadIds: string[],
    heads: { inbox?: string; archive?: string } = {},
    deletedThreadIds: string[] = [],
  ) {
    mocks.gmailListHistory.mockImplementation(
      async (_token: string, params: { labelId?: string }) =>
        params.labelId === "INBOX"
          ? { history: [], historyId: heads.inbox ?? "1001" }
          : {
              history: [
                {
                  id: "1001",
                  labelsRemoved: threadIds.map((threadId) => ({
                    labelIds: ["INBOX"],
                    message: { id: `${threadId}-m1`, threadId },
                  })),
                  messagesDeleted: deletedThreadIds.map((threadId) => ({
                    message: { id: `${threadId}-m1`, threadId },
                  })),
                },
              ],
              historyId: heads.archive ?? "1001",
            },
    );
  }

  // The archive stream serves one record per page; the second page is the last.
  function twoPageArchive() {
    mocks.gmailListHistory.mockImplementation(
      async (
        _token: string,
        params: { labelId?: string; startHistoryId: string },
      ) => {
        if (params.labelId === "INBOX")
          return { history: [], historyId: "1010" };
        return BigInt(params.startHistoryId) < 1002n
          ? {
              history: [{ id: "1002", labelsRemoved: [] }],
              historyId: "1010",
              nextPageToken: "more",
            }
          : { history: [{ id: "1003", labelsRemoved: [] }], historyId: "1010" };
      },
    );
  }

  function minimalThread(id: string, messageLabels: string[][]) {
    return {
      id,
      data: {
        id,
        messages: messageLabels.map((labelIds, index) => ({
          id: `${id}-m${index}`,
          labelIds,
        })),
      },
    };
  }

  it("treats a final page that exactly fills the cap as a complete listing", async () => {
    currentRow = baseRow({
      historyId: null,
      fullSyncHistoryId: "9000",
      fullSyncStartedAt: Date.now() - 1_000,
      fullSyncPageToken: "1990",
      fullSyncListedCount: 1_990,
      labels: null,
      labelsUpdatedAt: null,
    });
    mocks.gmailListThreads.mockResolvedValue({
      threads: Array.from({ length: 10 }, (_, index) => ({ id: `t${index}` })),
    });
    mocks.gmailBatchGetThreads.mockResolvedValue([]);

    const result = await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
      loadOlder: true,
    });

    expect(result.state).toBe("ready");
    expect(mocks.gmailListLabels).toHaveBeenCalled();
    expect(mocks.patchSyncAccount).toHaveBeenLastCalledWith(
      OWNER,
      ACCOUNT,
      expect.objectContaining({
        fullSyncPhase: null,
        labels: expect.any(Array),
      }),
      { claimId: "claim-1" },
    );
  });

  describe("reconcile at the cap", () => {
    function reconcileRow() {
      currentRow = baseRow({
        historyId: "1000",
        fullSyncPhase: "reconcile",
        fullSyncReconcilePageToken: null,
        fullSyncReconcilePendingIds: [],
        fullSyncReconcilePasses: 1,
        fullSyncListedCount: 2_000,
      });
    }

    it("compares an inbox of exactly the cap against Gmail's total", async () => {
      reconcileRow();
      mocks.countInboxThreads.mockResolvedValue(2_000);
      mocks.gmailGetLabel.mockResolvedValue({
        id: "INBOX",
        name: "INBOX",
        threadsTotal: 2_000,
        threadsUnread: 0,
      });

      await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });

      expect(mocks.countInboxThreads).toHaveBeenCalled();
      expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
        OWNER,
        ACCOUNT,
        expect.objectContaining({
          fullSyncPhase: null,
          labels: expect.any(Array),
        }),
        { claimId: "claim-1" },
      );
    });

    it("skips the comparison when Gmail has more inbox than the cap", async () => {
      reconcileRow();
      mocks.countInboxThreads.mockResolvedValue(2_000);
      mocks.gmailGetLabel.mockResolvedValue({
        id: "INBOX",
        name: "INBOX",
        threadsTotal: 2_500,
        threadsUnread: 0,
      });

      await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
        loadOlder: true,
      });

      expect(mocks.countInboxThreads).not.toHaveBeenCalled();
      expect(currentRow.fullSyncPhase).toBeNull();
    });
  });

  it("deletes an archived thread only after a minimal read shows no INBOX message", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "t9" }];
    archiveStream(["t9"]);
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      minimalThread("t9", [["SENT"], ["CATEGORY_UPDATES"]]),
    ]);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("ready");
    expect(mocks.gmailBatchGetThreads).toHaveBeenCalledTimes(1);
    expect(mocks.gmailBatchGetThreads).toHaveBeenCalledWith(
      "tok",
      ["t9"],
      "minimal",
      undefined,
      "incremental",
    );
    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "t9",
      expect.any(Number),
      {},
    );
    const [inboxCall, archiveCall] = mocks.gmailListHistory.mock.calls.map(
      (call) => call[1],
    );
    expect(inboxCall).toMatchObject({ labelId: "INBOX" });
    expect(inboxCall.historyTypes).toEqual(
      expect.arrayContaining(["messageAdded", "labelAdded"]),
    );
    expect(archiveCall.labelId).toBeUndefined();
    expect(archiveCall.historyTypes).toEqual([
      "labelRemoved",
      "messageDeleted",
    ]);
  });

  it("keeps a thread when another message still has INBOX and rehydrates it next step", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "t9" }];
    archiveStream(["t9"]);
    mocks.gmailBatchGetThreads
      .mockResolvedValueOnce([minimalThread("t9", [[], ["INBOX", "UNREAD"]])])
      .mockResolvedValueOnce([
        {
          id: "t9",
          data: thread("t9", { from: "a@ex.com", labelIds: ["INBOX"] }),
        },
      ]);

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalled();
    expect(first.backfillPending).toBe(true);
    expect(currentRow.hydratePendingIds).toEqual(["t9"]);

    const second = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.gmailBatchGetThreads.mock.calls[1][1]).toEqual(["t9"]);
    expect(mocks.gmailBatchGetThreads.mock.calls[1][2]).toBe("metadata");
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalled();
    expect(currentRow.hydratePendingIds).toEqual([]);
    expect(second.backfillPending).toBeUndefined();
  });

  it("deletes a thread Gmail no longer has, and skips threads with no cached row", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "gone" }];
    archiveStream(["gone", "uncached"]);
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      { id: "gone", data: null, error: "HTTP 404 not found" },
    ]);

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.gmailBatchGetThreads.mock.calls[0][1]).toEqual(["gone"]);
    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledTimes(1);
    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "gone",
      expect.any(Number),
      {},
    );
  });

  it("keeps an archived thread queued when the guarded delete skips a concurrently updated row, then cleans it next step", async () => {
    currentRow = baseRow({ historyId: "1000", archiveHistoryId: "1000" });
    fakeRows = [{ threadId: "kept" }, { threadId: "gone" }];
    const archive = [
      {
        id: "1002",
        labelsRemoved: ["kept", "gone"].map((threadId) => ({
          labelIds: ["INBOX"],
          message: { id: `${threadId}-m1`, threadId },
        })),
      },
    ];
    mocks.gmailListHistory.mockImplementation(
      async (
        _token: string,
        params: { labelId?: string; startHistoryId: string },
      ) =>
        params.labelId === "INBOX"
          ? { history: [], historyId: "1002" }
          : {
              history: archive.filter(
                (record) => BigInt(record.id) > BigInt(params.startHistoryId),
              ),
              historyId: "1002",
            },
    );
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[]) =>
        requested.map((id) => minimalThread(id, [["CATEGORY_UPDATES"]])),
    );
    // A local write landed on "kept" after the Gmail read began, so the guarded
    // delete skips it on the first step only.
    let concurrentWrite = true;
    mocks.tryDeleteInboxThreadRow.mockImplementation(
      async (_owner, _account, threadId: string) => {
        if (threadId === "kept" && concurrentWrite) return "skipped" as const;
        fakeRows = fakeRows.filter((row) => row.threadId !== threadId);
        return "removed" as const;
      },
    );

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(fakeRows).toEqual([{ threadId: "kept" }]);
    expect(currentRow.archivePendingIds).toEqual(["kept"]);
    expect(first.backfillPending).toBe(true);

    concurrentWrite = false;
    const second = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(fakeRows).toEqual([]);
    expect(currentRow.archivePendingIds).toEqual([]);
    expect(second.backfillPending).toBeUndefined();
  });

  it("requeues a hydrated 404 thread whose delete the write guard skipped, then removes it next step", async () => {
    currentRow = baseRow({ historyId: "1000", archiveHistoryId: "1000" });
    fakeRows = [{ threadId: "gone" }];
    const inbox = [
      {
        id: "1001",
        messagesDeleted: [{ message: { id: "g-m1", threadId: "gone" } }],
      },
    ];
    mocks.gmailListHistory.mockImplementation(
      async (
        _token: string,
        params: { labelId?: string; startHistoryId: string },
      ) => ({
        history:
          params.labelId === "INBOX"
            ? inbox.filter(
                (record) => BigInt(record.id) > BigInt(params.startHistoryId),
              )
            : [],
        historyId: "1001",
      }),
    );
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[]) =>
        requested.map((id) => ({ id, data: null, error: "HTTP 404 gone" })),
    );
    let concurrentWrite = true;
    mocks.tryDeleteInboxThreadRow.mockImplementation(
      async (_owner, _account, threadId: string) => {
        if (concurrentWrite) return "skipped" as const;
        fakeRows = fakeRows.filter((row) => row.threadId !== threadId);
        return "removed" as const;
      },
    );

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(currentRow.hydratePendingIds).toEqual(["gone"]);
    expect(first.backfillPending).toBe(true);

    concurrentWrite = false;
    const second = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(fakeRows).toEqual([]);
    expect(currentRow.hydratePendingIds).toEqual([]);
    expect(second.backfillPending).toBeUndefined();
  });

  it.each([
    ["null data", null],
    ["a thread with no messages array", { id: "t1" }],
    ["an empty messages array", { id: "t1", messages: [] }],
    ["a message that is not an object", { id: "t1", messages: ["x"] }],
    [
      "labelIds that is not an array",
      { id: "t1", messages: [{ id: "m1", labelIds: "INBOX" }] },
    ],
  ])(
    "treats %s from verification as a failed read, not proof of archival",
    async (_name, data) => {
      currentRow = baseRow({ historyId: "1000" });
      fakeRows = [{ threadId: "t1" }];
      archiveStream(["t1"]);
      mocks.gmailBatchGetThreads.mockResolvedValueOnce([{ id: "t1", data }]);

      const result = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
      });

      expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalled();
      expect(currentRow.degraded.verify).toEqual(["t1"]);
      expect(result.degraded).toEqual({ count: 1, kind: "malformed_response" });
    },
  );

  it("still reads a message with no labelIds as archived", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "t1" }];
    archiveStream(["t1"]);
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      { id: "t1", data: { id: "t1", messages: [{ id: "m1" }] } },
    ]);

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "t1",
      expect.any(Number),
      {},
    );
  });

  it("keeps the row and degrades the thread when a hydration payload is malformed", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "t1" }];
    mocks.gmailListHistory.mockImplementation(
      async (_token: string, params: { labelId?: string }) =>
        params.labelId === "INBOX"
          ? {
              history: [
                {
                  id: "1001",
                  messagesAdded: [{ message: { id: "m1", threadId: "t1" } }],
                },
              ],
              historyId: "1001",
            }
          : { history: [], historyId: "1001" },
    );
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      { id: "t1", data: { id: "t1", messages: [] } },
    ]);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalled();
    expect(mocks.upsertInboxThreadRows).not.toHaveBeenCalled();
    expect(currentRow.degraded.hydrate).toEqual(["t1"]);
    expect(result.degraded).toEqual({ count: 1, kind: "malformed_response" });
  });

  it("drops failing verify ids whose cached row is gone, due or not, and keeps the rest", async () => {
    const now = Date.now();
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      degraded: {
        hydrate: [],
        verify: ["purged-due", "purged-waiting", "cached-waiting"],
        kind: "http_500",
        attempts: {
          "v:purged-waiting": { count: 3, nextAt: now + 3_600_000 },
          "v:cached-waiting": { count: 3, nextAt: now + 3_600_000 },
        },
      },
    });
    fakeRows = [{ threadId: "cached-waiting" }];
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1000",
    });
    mocks.gmailBatchGetThreads.mockResolvedValue([]);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(currentRow.degraded.verify).toEqual(["cached-waiting"]);
    expect(Object.keys(currentRow.degraded.attempts)).toEqual([
      "v:cached-waiting",
    ]);
    expect(result.degraded).toMatchObject({ count: 1 });
    // Nothing was left to read for the purged ids.
    expect(mocks.gmailBatchGetThreads).not.toHaveBeenCalled();
  });

  it("drops a failing hydrate id once a read confirms the thread is gone", async () => {
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      degraded: {
        hydrate: ["gone", "still-bad"],
        verify: [],
        kind: "http_500",
      },
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1000",
    });
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[]) =>
        requested.map((id) =>
          id === "gone"
            ? { id, data: null, error: "HTTP 404 not found" }
            : { id, data: null, error: "HTTP 500 backend" },
        ),
    );

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(currentRow.degraded.hydrate).toEqual(["still-bad"]);
  });

  it("keeps a failing candidate pending at the back and still hydrates new mail", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "bad" }, { threadId: "good" }];
    mocks.gmailListHistory.mockImplementation(
      async (_token: string, params: { labelId?: string }) =>
        params.labelId === "INBOX"
          ? {
              history: [
                {
                  id: "1001",
                  messagesAdded: [{ message: { id: "n-m1", threadId: "new" } }],
                },
              ],
              historyId: "1002",
            }
          : {
              history: [
                {
                  id: "1002",
                  labelsRemoved: ["bad", "good"].map((threadId) => ({
                    labelIds: ["INBOX"],
                    message: { id: `${threadId}-m1`, threadId },
                  })),
                },
              ],
              historyId: "1002",
            },
    );
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[], format: string) =>
        requested.map((id) => {
          if (format === "minimal") {
            return id === "bad"
              ? { id, data: null, error: "HTTP 500 backend" }
              : minimalThread(id, [["CATEGORY_UPDATES"]]);
          }
          return {
            id,
            data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
          };
        }),
    );

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("ready");
    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "good",
      expect.any(Number),
      {},
    );
    expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "bad",
      expect.anything(),
      expect.anything(),
    );
    const hydrated = mocks.gmailBatchGetThreads.mock.calls
      .filter((call) => call[2] === "metadata")
      .flatMap((call) => call[1]);
    expect(hydrated).toEqual(["new"]);
    // Failed candidates are held apart from pending work and reported as degraded.
    expect(currentRow.archivePendingIds).toEqual([]);
    expect(currentRow.degraded).toMatchObject({
      hydrate: [],
      verify: ["bad"],
      kind: "http_500",
    });
    expect(result.backfillPending).toBeUndefined();
    expect(result.degraded).toEqual({ count: 1, kind: "http_500" });
  });

  it("runs the archive cleanup even when a new thread keeps failing to hydrate", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "gone" }];
    mocks.gmailListHistory.mockImplementation(
      async (_token: string, params: { labelId?: string }) =>
        params.labelId === "INBOX"
          ? {
              history: [
                {
                  id: "1001",
                  messagesAdded: [
                    { message: { id: "bad-m1", threadId: "bad" } },
                    { message: { id: "ok-m1", threadId: "ok" } },
                  ],
                },
              ],
              historyId: "1002",
            }
          : {
              history: [
                {
                  id: "1002",
                  labelsRemoved: [
                    {
                      labelIds: ["INBOX"],
                      message: { id: "gone-m1", threadId: "gone" },
                    },
                  ],
                },
              ],
              historyId: "1002",
            },
    );
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[], format: string) =>
        requested.map((id) => {
          if (format === "minimal") return minimalThread(id, [["TRASH"]]);
          return id === "bad"
            ? { id, data: null, error: "HTTP 500 backend" }
            : {
                id,
                data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
              };
        }),
    );

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("ready");
    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "gone",
      expect.any(Number),
      {},
    );
    expect(mocks.upsertInboxThreadRows).toHaveBeenCalled();
    expect(currentRow.hydratePendingIds).toEqual([]);
    expect(currentRow.degraded.hydrate).toEqual(["bad"]);
    expect(result.backfillPending).toBeUndefined();
    expect(result.degraded).toEqual({ count: 1, kind: "http_500" });

    // Next step: the failing id is retried alone, stays degraded (never
    // pending), and still cannot block anything.
    const again = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(currentRow.hydratePendingIds).toEqual([]);
    expect(currentRow.degraded.hydrate).toEqual(["bad"]);
    expect(again.backfillPending).toBeUndefined();
    expect(again.degraded?.count).toBe(1);
  });

  it("saves the pending lists and cleanup before rethrowing a whole-read hydrate failure", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "gone" }];
    mocks.gmailListHistory.mockImplementation(
      async (_token: string, params: { labelId?: string }) =>
        params.labelId === "INBOX"
          ? {
              history: [
                {
                  id: "1001",
                  messagesAdded: [{ message: { id: "n-m1", threadId: "n" } }],
                },
              ],
              historyId: "1002",
            }
          : {
              history: [
                {
                  id: "1002",
                  labelsRemoved: [
                    {
                      labelIds: ["INBOX"],
                      message: { id: "gone-m1", threadId: "gone" },
                    },
                  ],
                },
              ],
              historyId: "1002",
            },
    );
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[], format: string) => {
        if (format === "minimal") {
          return requested.map((id) => minimalThread(id, [["TRASH"]]));
        }
        throw new mocks.GmailQuotaCooldownError(5);
      },
    );

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "gone",
      expect.any(Number),
      {},
    );
    expect(currentRow.historyId).toBe("1002");
    expect(currentRow.hydratePendingIds).toEqual(["n"]);
  });

  it("reports a non-quota verification batch failure as degraded instead of a clean ready", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "t1" }];
    archiveStream(["t1"]);
    mocks.gmailBatchGetThreads.mockRejectedValue(
      Object.assign(new Error("socket hang up"), { name: "FetchError" }),
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.state).toBe("ready");
    expect(result.degraded).toEqual({ count: 1, kind: "FetchError" });
    expect(result.backfillPending).toBeUndefined();
    expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalled();
    expect(currentRow.degraded.verify).toEqual(["t1"]);
    expect(JSON.stringify(result)).not.toContain("socket hang up");
  });

  it("reports stored failures as degraded, not pending, when another worker holds the claim", async () => {
    currentRow = baseRow({
      historyId: "1000",
      status: "idle",
      hydratePendingIds: [],
      degraded: { hydrate: ["bad"], verify: [], kind: "http_500" },
    });
    mocks.claimSyncAccount.mockResolvedValue(null);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(result.backfillPending).toBeUndefined();
    expect(result.degraded).toEqual({ count: 1, kind: "http_500" });
  });

  it("retries degraded threads every step even behind a backlog larger than the budget", async () => {
    const backlog = Array.from({ length: 400 }, (_, index) => `p${index}`);
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      hydratePendingIds: backlog,
      degraded: { hydrate: ["bad1", "bad2"], verify: [], kind: "http_500" },
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1000",
    });
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[]) =>
        requested.map((id) =>
          id.startsWith("bad")
            ? { id, data: null, error: "HTTP 500 backend" }
            : {
                id,
                data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
              },
        ),
    );

    // Each step runs after the longest backoff, so the retries are due every time.
    const base = Date.now();
    const clock = vi.spyOn(Date, "now");
    const perStep: string[][] = [];
    for (let step = 0; step < 4; step++) {
      clock.mockReturnValue(base + step * 7 * RETRY_HOUR);
      const before = mocks.gmailBatchGetThreads.mock.calls.length;
      await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
      perStep.push(
        mocks.gmailBatchGetThreads.mock.calls
          .slice(before)
          .flatMap((call) => call[1] as string[]),
      );
    }

    clock.mockRestore();
    for (const ids of perStep) {
      expect(ids.length).toBeLessThanOrEqual(70);
      expect(ids).toEqual(expect.arrayContaining(["bad1", "bad2"]));
    }
    // The backlog drains alongside the retries.
    expect(currentRow.hydratePendingIds.length).toBeLessThan(400 - 4 * 60);
    expect(currentRow.degraded.hydrate.sort()).toEqual(["bad1", "bad2"]);
  });

  it("rotates failed retries to the back so every degraded id gets a turn", async () => {
    const degradedIds = Array.from({ length: 12 }, (_, index) => `d${index}`);
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      hydratePendingIds: Array.from({ length: 400 }, (_, index) => `p${index}`),
      degraded: { hydrate: degradedIds, verify: [], kind: "http_500" },
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1000",
    });
    // The first five always fail; the rest read fine once retried.
    const alwaysFailing = new Set(degradedIds.slice(0, 5));
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[]) =>
        requested.map((id) =>
          alwaysFailing.has(id)
            ? { id, data: null, error: "HTTP 500 backend" }
            : {
                id,
                data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
              },
        ),
    );

    const retried = new Set<string>();
    for (let step = 0; step < 3; step++) {
      const before = mocks.gmailBatchGetThreads.mock.calls.length;
      await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
      for (const call of mocks.gmailBatchGetThreads.mock.calls.slice(before)) {
        for (const id of call[1] as string[]) {
          if (id.startsWith("d")) retried.add(id);
        }
      }
    }

    expect([...retried].sort()).toEqual([...degradedIds].sort());
  });

  it("keeps the incremental step's degraded and pending flags when reconciliation runs after it", async () => {
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      fullSyncPhase: "reconcile",
      fullSyncReconcilePageToken: null,
      fullSyncReconcilePendingIds: [],
      fullSyncReconcilePasses: 1,
      hydratePendingIds: Array.from({ length: 100 }, (_, index) => `p${index}`),
    });
    fakeRows = [{ threadId: "bad" }];
    archiveStream(["bad"]);
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[], format: string) =>
        requested.map((id) =>
          format === "minimal"
            ? { id, data: null, error: "HTTP 500 backend" }
            : {
                id,
                data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
              },
        ),
    );

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    // Reconciliation itself finishes clean; the incremental step's work still shows.
    expect(currentRow.fullSyncPhase).toBeNull();
    expect(result.degraded).toEqual({ count: 1, kind: "http_500" });
    expect(result.backfillPending).toBe(true);
  });

  it("persists an unfinished archive stream so a reload still reports pending", async () => {
    currentRow = baseRow({ historyId: "1000", archiveHistoryId: "1000" });
    twoPageArchive();

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(first).toMatchObject({ state: "initial", backfillPending: true });
    expect(currentRow.archiveHistoryPending).toBe(true);

    // A reload while another worker holds the claim reads the stored row.
    mocks.claimSyncAccount.mockResolvedValue(null);
    const reloaded = await syncInboxAccount(OWNER, ACCOUNT, {
      budgetMs: 5_000,
    });
    expect(reloaded).toMatchObject({ state: "initial", backfillPending: true });
    mocks.claimSyncAccount.mockImplementation(async () => ({
      claimId: "claim-1",
      row: { ...currentRow, status: "syncing", syncClaimId: "claim-1" },
    }));

    // The next step drains the last page and the marker clears.
    const done = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(currentRow.archiveHistoryPending).toBe(false);
    expect(done.state).toBe("ready");
    expect(done.backfillPending).toBeUndefined();
  });

  it("keeps an archive candidate that is also being hydrated until its hydration succeeds", async () => {
    currentRow = baseRow({ historyId: "1000", archiveHistoryId: "1000" });
    fakeRows = [{ threadId: "x" }];
    const inbox = [
      {
        id: "1001",
        messagesAdded: [{ message: { id: "x-m2", threadId: "x" } }],
      },
    ];
    const archive = [
      {
        id: "1002",
        labelsRemoved: [
          { labelIds: ["INBOX"], message: { id: "x-m1", threadId: "x" } },
        ],
      },
    ];
    mocks.gmailListHistory.mockImplementation(
      async (
        _token: string,
        params: { labelId?: string; startHistoryId: string },
      ) => ({
        history: (params.labelId === "INBOX" ? inbox : archive).filter(
          (record) => BigInt(record.id) > BigInt(params.startHistoryId),
        ),
        historyId: "1002",
      }),
    );
    let hydrateFails = true;
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[], format: string) =>
        requested.map((id) => {
          if (format === "minimal") return minimalThread(id, [["TRASH"]]);
          return hydrateFails
            ? { id, data: null, error: "HTTP 500 backend" }
            : {
                id,
                data: thread(id, { from: "a@ex.com", labelIds: ["TRASH"] }),
              };
        }),
    );

    const first = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    // Both cursors moved, hydration failed, and the archive event is still held.
    expect(currentRow.historyId).toBe("1002");
    expect(currentRow.archiveHistoryId).toBe("1002");
    expect(currentRow.degraded.hydrate).toEqual(["x"]);
    expect(currentRow.archivePendingIds).toEqual(["x"]);
    expect(first.backfillPending).toBeUndefined();
    expect(first.degraded?.count).toBe(1);
    expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalled();

    hydrateFails = false;
    // The failed hydration is retried once its backoff has passed.
    const clock = vi
      .spyOn(Date, "now")
      .mockReturnValue(Date.now() + 7 * RETRY_HOUR);
    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    clock.mockRestore();

    // Hydration now settles the thread from its payload; nothing is left over.
    expect(currentRow.archivePendingIds).toEqual([]);
    expect(currentRow.degraded.hydrate).toEqual([]);
    const minimalReads = mocks.gmailBatchGetThreads.mock.calls.filter(
      (call) => call[2] === "minimal",
    );
    expect(minimalReads).toEqual([]);
  });

  it("reports corrupt stored state as degraded from the step status", async () => {
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      corrupt: { archive_pending_ids_json: "{not json" },
    });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1000",
    });

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    // The evidence itself is written by the store boundary (see the PGlite
    // spec); here only the reported status is asserted.
    expect(result.degraded).toEqual({ count: 1, kind: "corrupt_state" });
  });

  it("clears the degraded record once the failing thread reads again", async () => {
    currentRow = baseRow({
      historyId: "1000",
      archiveHistoryId: "1000",
      degraded: { hydrate: [], verify: ["t1"], kind: "http_500" },
    });
    fakeRows = [{ threadId: "t1" }];
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1000",
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      minimalThread("t1", [["TRASH"]]),
    ]);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "t1",
      expect.any(Number),
      {},
    );
    expect(currentRow.degraded).toMatchObject({
      hydrate: [],
      verify: [],
      kind: "http_500",
    });
    expect(result.degraded).toBeUndefined();
  });

  it("runs hydration after a quota cooldown ends verification, leaving candidates in place", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "t1" }, { threadId: "t2" }];
    mocks.gmailListHistory.mockImplementation(
      async (_token: string, params: { labelId?: string }) =>
        params.labelId === "INBOX"
          ? {
              history: [
                {
                  id: "1001",
                  messagesAdded: [{ message: { id: "n-m1", threadId: "new" } }],
                },
              ],
              historyId: "1002",
            }
          : {
              history: [
                {
                  id: "1002",
                  labelsRemoved: ["t1", "t2"].map((threadId) => ({
                    labelIds: ["INBOX"],
                    message: { id: `${threadId}-m1`, threadId },
                  })),
                },
              ],
              historyId: "1002",
            },
    );
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[], format: string) => {
        if (format === "minimal") throw new mocks.GmailQuotaCooldownError(5);
        return requested.map((id) => ({
          id,
          data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
        }));
      },
    );

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    const hydrated = mocks.gmailBatchGetThreads.mock.calls
      .filter((call) => call[2] === "metadata")
      .flatMap((call) => call[1]);
    expect(hydrated).toEqual(["new"]);
    expect(currentRow.archivePendingIds).toEqual(["t1", "t2"]);
    expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalled();
  });

  it("removes the cached thread of a permanently deleted message after a 404", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "dead" }];
    archiveStream([], {}, ["dead"]);
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      { id: "dead", data: null, error: "HTTP 404 not found" },
    ]);

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.tryDeleteInboxThreadRow).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      "dead",
      expect.any(Number),
      {},
    );
  });

  it("keeps a thread that lost one message to deletion but still has INBOX mail", async () => {
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = [{ threadId: "t1" }];
    archiveStream([], {}, ["t1"]);
    mocks.gmailBatchGetThreads
      .mockResolvedValueOnce([minimalThread("t1", [["INBOX"]])])
      .mockResolvedValueOnce([
        {
          id: "t1",
          data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
        },
      ]);

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.tryDeleteInboxThreadRow).not.toHaveBeenCalled();
    expect(mocks.gmailBatchGetThreads.mock.calls[1][2]).toBe("metadata");
  });

  it("splits a burst of inbox and archive work across steps inside the lane budget", async () => {
    const inboxIds = Array.from({ length: 120 }, (_, index) => `n${index}`);
    const archiveIds = Array.from({ length: 100 }, (_, index) => `a${index}`);
    currentRow = baseRow({ historyId: "1000" });
    fakeRows = archiveIds.map((threadId) => ({ threadId }));
    // History honors the stored cursor like Gmail does: only records after it.
    const records = [
      {
        id: "1001",
        messagesAdded: inboxIds.map((threadId) => ({
          message: { id: `${threadId}-m1`, threadId },
        })),
      },
    ];
    const archiveRecords = [
      {
        id: "1002",
        labelsRemoved: archiveIds.map((threadId) => ({
          labelIds: ["INBOX"],
          message: { id: `${threadId}-m1`, threadId },
        })),
      },
    ];
    mocks.gmailListHistory.mockImplementation(
      async (
        _token: string,
        params: { labelId?: string; startHistoryId: string },
      ) => {
        const source = params.labelId === "INBOX" ? records : archiveRecords;
        return {
          history: source.filter(
            (record) => BigInt(record.id) > BigInt(params.startHistoryId),
          ),
          historyId: "1002",
        };
      },
    );
    mocks.tryDeleteInboxThreadRow.mockImplementation(
      async (_owner, _account, threadId: string) => {
        fakeRows = fakeRows.filter((row) => row.threadId !== threadId);
      },
    );
    const hydrated = new Set<string>();
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[], format: string) =>
        requested.map((id) => {
          if (format === "minimal") {
            return minimalThread(id, [["CATEGORY_UPDATES"]]);
          }
          hydrated.add(id);
          return {
            id,
            data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
          };
        }),
    );

    const stepUnits: number[] = [];
    let backfillPending: boolean | undefined = true;
    for (let step = 0; step < 10 && backfillPending; step++) {
      const before = mocks.gmailBatchGetThreads.mock.calls.reduce(
        (sum, call) => sum + call[1].length,
        0,
      );
      const result = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
      });
      const after = mocks.gmailBatchGetThreads.mock.calls.reduce(
        (sum, call) => sum + call[1].length,
        0,
      );
      // 40 units per thread read plus the two 2-unit history reads.
      stepUnits.push((after - before) * 40 + 4);
      backfillPending = result.backfillPending;
    }

    expect(Math.max(...stepUnits)).toBeLessThanOrEqual(3_000);
    expect(backfillPending).toBeUndefined();
    expect(hydrated.size).toBe(120);
    expect(fakeRows).toEqual([]);
    expect(currentRow.hydratePendingIds).toEqual([]);
    expect(currentRow.archivePendingIds).toEqual([]);
    expect(currentRow.historyId).toBe("1002");
  });

  it("records the cursor and pending ids before a quota failure so a retry skips the page", async () => {
    const ids = Array.from({ length: 10 }, (_, index) => `q${index}`);
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockImplementation(
      async (_token: string, params: { labelId?: string }) =>
        params.labelId === "INBOX"
          ? {
              history: [
                {
                  id: "1001",
                  messagesAdded: ids.map((threadId) => ({
                    message: { id: `${threadId}-m1`, threadId },
                  })),
                },
              ],
              historyId: "1001",
            }
          : { history: [], historyId: "1001" },
    );
    mocks.gmailBatchGetThreads.mockRejectedValueOnce(
      new mocks.GmailQuotaCooldownError(5),
    );

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(currentRow.historyId).toBe("1001");
    expect(currentRow.hydratePendingIds).toEqual(ids);
  });

  describe("history cursors", () => {
    function twoStreams(inbox: unknown, archive: unknown) {
      mocks.gmailListHistory.mockImplementation(
        async (_token: string, params: { labelId?: string }) =>
          params.labelId === "INBOX" ? inbox : archive,
      );
    }

    it("moves each stream to its own head", async () => {
      currentRow = baseRow({ historyId: "1000" });
      twoStreams(
        { history: [], historyId: "1010" },
        { history: [], historyId: "1005" },
      );

      await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

      expect(currentRow.historyId).toBe("1010");
      expect(currentRow.archiveHistoryId).toBe("1005");
    });

    it("keeps ids beyond 2^53 exact", async () => {
      currentRow = baseRow({ historyId: "9007199254740990" });
      twoStreams(
        { history: [], historyId: "9007199254740993" },
        { history: [], historyId: "9007199254740992" },
      );

      await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

      expect(currentRow.historyId).toBe("9007199254740993");
      expect(currentRow.archiveHistoryId).toBe("9007199254740992");
    });

    it("holds an unfinished stream at its last record without holding the other", async () => {
      currentRow = baseRow({ historyId: "9007199254740990" });
      twoStreams(
        { history: [], historyId: "9007199254740999" },
        {
          history: [{ id: "9007199254740993" }],
          historyId: "9007199254740999",
          nextPageToken: "more",
        },
      );

      const result = await syncInboxAccount(OWNER, ACCOUNT, {
        budgetMs: 5_000,
      });

      expect(currentRow.historyId).toBe("9007199254740999");
      expect(currentRow.archiveHistoryId).toBe("9007199254740993");
      expect(result.state).toBe("initial");
    });

    it("starts the archive stream from its own cursor", async () => {
      currentRow = baseRow({ historyId: "1010", archiveHistoryId: "1005" });
      twoStreams(
        { history: [], historyId: "1010" },
        { history: [], historyId: "1010" },
      );

      await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

      const [inboxCall, archiveCall] = mocks.gmailListHistory.mock.calls.map(
        (call) => call[1],
      );
      expect(inboxCall.startHistoryId).toBe("1010");
      expect(archiveCall.startHistoryId).toBe("1005");
    });

    it("never rehydrates inbox events while the archive stream lags, and skips no archive event", async () => {
      const archived = ["x1", "x2", "x3", "x4"];
      currentRow = baseRow({ historyId: "1000" });
      fakeRows = archived.map((threadId) => ({ threadId }));
      const inboxRecords = [
        {
          id: "1001",
          messagesAdded: [{ message: { id: "new-m1", threadId: "new" } }],
        },
      ];
      // One archive record per page, like a stream that pages slowly.
      const archiveRecords = archived.map((threadId, index) => ({
        id: String(1002 + index),
        labelsRemoved: [
          { labelIds: ["INBOX"], message: { id: `${threadId}-m1`, threadId } },
        ],
      }));
      mocks.gmailListHistory.mockImplementation(
        async (
          _token: string,
          params: { labelId?: string; startHistoryId: string },
        ) => {
          const after = BigInt(params.startHistoryId);
          if (params.labelId === "INBOX") {
            return {
              history: inboxRecords.filter(
                (record) => BigInt(record.id) > after,
              ),
              historyId: "1010",
            };
          }
          const next = archiveRecords.filter(
            (record) => BigInt(record.id) > after,
          );
          return {
            history: next.slice(0, 1),
            historyId: "1010",
            ...(next.length > 1 ? { nextPageToken: "more" } : {}),
          };
        },
      );
      mocks.tryDeleteInboxThreadRow.mockImplementation(
        async (_owner, _account, threadId: string) => {
          fakeRows = fakeRows.filter((row) => row.threadId !== threadId);
        },
      );
      mocks.gmailBatchGetThreads.mockImplementation(
        async (_token: string, requested: string[], format: string) =>
          requested.map((id) =>
            format === "minimal"
              ? minimalThread(id, [["CATEGORY_UPDATES"]])
              : {
                  id,
                  data: thread(id, { from: "a@ex.com", labelIds: ["INBOX"] }),
                },
          ),
      );

      for (let step = 0; step < 6; step++) {
        await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
      }

      const hydrations = mocks.gmailBatchGetThreads.mock.calls
        .filter((call) => call[2] === "metadata")
        .flatMap((call) => call[1] as string[]);
      expect(hydrations).toEqual(["new"]);
      expect(fakeRows).toEqual([]);
      expect(currentRow.historyId).toBe("1010");
      expect(currentRow.archiveHistoryId).toBe("1010");
    });
  });

  it("purges expired archived rows and trims only when history changed", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockResolvedValue({
      history: [],
      historyId: "1001",
    });

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.purgeArchivedInboxThreadRows).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      expect.any(Number),
      {},
    );
    expect(mocks.trimInboxThreadRows).not.toHaveBeenCalled();
  });

  it("trims in-inbox overflow after history adds threads", async () => {
    currentRow = baseRow({ historyId: "1000" });
    mocks.gmailListHistory.mockResolvedValue({
      history: [
        {
          messagesAdded: [{ message: { id: "t1-m1", threadId: "t1" } }],
        },
      ],
      historyId: "1001",
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: thread("t1", { from: "a@ex.com", labelIds: ["INBOX"] }),
      },
    ]);

    await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });

    expect(mocks.trimInboxThreadRows).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      2_000,
      {},
    );
  });
});

describe("resetInboxSync", () => {
  it("clears history for every connected account when no accountEmail is given", async () => {
    mocks.getConnectedAccountsWithErrors.mockResolvedValue({
      accounts: ["a@example.com", "b@example.com"],
      errors: [],
    });

    await resetInboxSync(OWNER);

    expect(mocks.resetSyncAccountProgress).toHaveBeenCalledWith(
      OWNER,
      "a@example.com",
    );
    expect(mocks.resetSyncAccountProgress).toHaveBeenCalledWith(
      OWNER,
      "b@example.com",
    );
  });

  it("resets a managed workspace grant with no per-user OAuth row", async () => {
    mocks.listOAuthAccountsByOwner.mockResolvedValue([]);
    mocks.getConnectedAccountsWithErrors.mockResolvedValue({
      accounts: ["managed@example.com"],
      errors: [],
    });

    await resetInboxSync(OWNER);

    expect(mocks.resetSyncAccountProgress).toHaveBeenCalledWith(
      OWNER,
      "managed@example.com",
    );
    expect(mocks.readSyncAccounts).not.toHaveBeenCalled();
  });
});

describe("ensureInboxFresh — managed workspace grant", () => {
  it("syncs a recent account when the pending push generation advances from 9 to 10", async () => {
    currentRow = baseRow({
      historyId: "500",
      lastSyncedAt: Date.now(),
      lastPushGeneration: 9,
    });
    mocks.ensureSyncAccountRow.mockResolvedValue(currentRow);
    mocks.readInboxPushGeneration.mockResolvedValue(10);
    mocks.gmailListHistory.mockResolvedValue({ historyId: "600", history: [] });

    const statuses = await ensureInboxFresh(OWNER, { budgetMs: 5_000 });

    expect(statuses).toEqual([
      expect.objectContaining({ accountEmail: ACCOUNT, state: "ready" }),
    ]);
    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      { lastPushGeneration: 10 },
      { claimId: "claim-1" },
    );
  });

  it("leaves a newer push generation pending when it arrives during sync", async () => {
    let liveGeneration = 2;
    currentRow = baseRow({
      historyId: "500",
      lastSyncedAt: Date.now(),
      lastPushGeneration: 1,
    });
    mocks.ensureSyncAccountRow.mockImplementation(async () => currentRow);
    mocks.readInboxPushGeneration.mockImplementation(
      async () => liveGeneration,
    );
    mocks.gmailListHistory.mockImplementationOnce(async () => {
      liveGeneration = 3;
      return { historyId: "600", history: [] };
    });

    await ensureInboxFresh(OWNER, { budgetMs: 5_000 });

    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      { lastPushGeneration: 2 },
      { claimId: "claim-1" },
    );

    currentRow = baseRow({
      historyId: "600",
      lastSyncedAt: Date.now(),
      lastPushGeneration: 2,
    });
    mocks.gmailListHistory.mockResolvedValueOnce({
      historyId: "700",
      history: [],
    });
    const nextStatuses = await ensureInboxFresh(OWNER, { budgetMs: 5_000 });

    expect(nextStatuses).toEqual([
      expect.objectContaining({ accountEmail: ACCOUNT, state: "ready" }),
    ]);
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(2);
    expect(mocks.patchSyncAccount).toHaveBeenCalledWith(
      OWNER,
      ACCOUNT,
      { lastPushGeneration: 3 },
      { claimId: "claim-1" },
    );
  });

  it("syncs a managed grant even when listOAuthAccountsByOwner reports no accounts", async () => {
    mocks.listOAuthAccountsByOwner.mockResolvedValue([]);
    mocks.getConnectedAccountsWithErrors.mockResolvedValue({
      accounts: ["managed@example.com"],
      errors: [],
    });
    currentRow = baseRow({
      accountEmail: "managed@example.com",
      historyId: "500",
    });
    mocks.ensureSyncAccountRow.mockResolvedValue(currentRow);
    mocks.getClientForConnectedAccount.mockResolvedValue({
      accessToken: "tok",
      email: "managed@example.com",
    });
    mocks.gmailListHistory.mockResolvedValue({
      historyId: "600",
      history: [],
    });

    const statuses = await ensureInboxFresh(OWNER, { budgetMs: 5_000 });

    expect(statuses).toEqual([
      expect.objectContaining({
        accountEmail: "managed@example.com",
        state: "ready",
      }),
    ]);
    expect(mocks.ensureSyncAccountRow).toHaveBeenCalledWith(
      OWNER,
      "managed@example.com",
    );
  });

  it("reuses one connected-account inventory across a multi-account full sync", async () => {
    const accountA = "acct-a@example.com";
    const accountB = "acct-b@example.com";
    const accounts = [accountA, accountB];
    mocks.getConnectedAccountsWithErrors.mockResolvedValue({
      accounts,
      errors: [],
    });
    mocks.ensureSyncAccountRow.mockImplementation(
      async (_owner, accountEmail) =>
        baseRow({ accountEmail, historyId: null }),
    );
    mocks.claimSyncAccount.mockImplementation(async (_owner, accountEmail) => ({
      claimId: `claim-${accountEmail}`,
      row: baseRow({
        accountEmail,
        historyId: null,
        syncClaimId: `claim-${accountEmail}`,
      }),
    }));
    mocks.getClientForConnectedAccount.mockImplementation(
      async (_owner, accountEmail) => ({
        accessToken: accountEmail,
        email: accountEmail,
      }),
    );
    mocks.gmailGetProfile.mockResolvedValue({ historyId: "900" });
    mocks.gmailListThreads.mockImplementation(async (accessToken: string) =>
      accessToken === accountA
        ? { threads: [{ id: "thread-a" }] }
        : { threads: [] },
    );
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "thread-a",
        data: {
          id: "thread-a",
          historyId: "900",
          snippet: "sent reply",
          messages: [
            {
              id: "external-message",
              threadId: "thread-a",
              internalDate: "1700000000000",
              labelIds: ["INBOX"],
              snippet: "received message",
              payload: {
                headers: [
                  { name: "From", value: "External <external@example.com>" },
                  { name: "To", value: accountA },
                  { name: "Subject", value: "Thread" },
                ],
              },
            },
            {
              id: "connected-message",
              threadId: "thread-a",
              internalDate: "1700000001000",
              labelIds: ["INBOX"],
              snippet: "sent reply",
              payload: {
                headers: [
                  { name: "From", value: `Account B <${accountB}>` },
                  { name: "To", value: "external@example.com" },
                  { name: "Subject", value: "Re: Thread" },
                ],
              },
            },
          ],
        },
      },
    ] as any);

    const statuses = await ensureInboxFresh(OWNER, { budgetMs: 5_000 });

    expect(statuses).toHaveLength(2);
    expect(mocks.getConnectedAccountsWithErrors).toHaveBeenCalledTimes(1);
    const upsertedRows = mocks.upsertInboxThreadRows.mock.calls.flatMap(
      ([rows]) => rows,
    );
    expect(upsertedRows).toHaveLength(1);
    expect(upsertedRows[0].fromEmail).toBe("external@example.com");
  });
});

describe("syncInbox — steady-account short-circuit", () => {
  const MINUTE = 60_000;
  const HOUR = 60 * MINUTE;

  function steadyRow(overrides: Partial<Record<string, unknown>> = {}) {
    currentRow = baseRow({
      status: "idle",
      syncClaimId: null,
      syncClaimedAt: null,
      historyId: "500",
      lastSyncedAt: Date.now(),
      lastPushGeneration: 0,
      lastWatchRenewedAt: null,
      ...overrides,
    });
    return currentRow;
  }

  beforeEach(() => {
    mocks.gmailListHistory.mockResolvedValue({ historyId: "600", history: [] });
  });

  it("returns an account synced inside its push window without Gmail calls", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 30_000,
      lastWatchRenewedAt: Date.now() - HOUR,
    });

    const result = await syncInbox(OWNER);

    expect(mocks.claimSyncAccount).not.toHaveBeenCalled();
    expect(mocks.getClientForConnectedAccount).not.toHaveBeenCalled();
    expect(mocks.gmailListHistory).not.toHaveBeenCalled();
    expect(result.accounts[0]).toMatchObject({
      state: "ready",
      changed: false,
      pushWatch: "active",
    });
  });

  it("syncs an active-watch account once its 60s window has passed", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - MINUTE - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
    });

    await syncInbox(OWNER);

    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
  });

  it("keeps a fallback account inside its 20s window and syncs it after", async () => {
    steadyRow({ lastSyncedAt: Date.now() - 10_000 });
    await syncInbox(OWNER);
    expect(mocks.claimSyncAccount).not.toHaveBeenCalled();

    steadyRow({ lastSyncedAt: Date.now() - 25_000 });
    await syncInbox(OWNER);
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
  });

  it("does not short-circuit an account whose renewed watch has lapsed", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 30_000,
      lastWatchRenewedAt: Date.now() - 13 * HOUR,
    });

    const result = await syncInbox(OWNER);

    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
    expect(result.accounts[0].pushWatch).toBe("fallback");
  });

  it("does not short-circuit an explicitly requested older page", async () => {
    steadyRow({
      fullSyncPageToken: "page-2",
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
    });

    await syncInbox(OWNER, { loadOlder: true });

    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
  });

  it("never short-circuits a reconcile pass in progress", async () => {
    steadyRow({
      fullSyncPhase: "reconcile",
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
    });

    await syncInbox(OWNER);

    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
  });

  it("lets a pending push bypass the window", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
    });
    mocks.readInboxPushGeneration.mockResolvedValue(1);

    await syncInbox(OWNER);

    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["pending hydration", { hydratePendingIds: ["t1"] }],
    ["pending archive verification", { archivePendingIds: ["t1"] }],
    ["an unfinished archive stream", { archiveHistoryPending: true }],
    [
      "degraded reads",
      { degraded: { hydrate: ["t1"], verify: [], kind: "http_500" } },
    ],
  ])("never treats an account with %s as steady", async (_name, overrides) => {
    steadyRow({
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
      ...overrides,
    });
    mocks.gmailBatchGetThreads.mockResolvedValue([]);

    await syncInbox(OWNER);

    // The fast cadence continues: the account is synced, not short-circuited.
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
  });

  it("keeps corrupt stored state as a diagnostic that does not defeat the freshness gate", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
      corrupt: { archive_pending_ids_json: "{" },
    });

    const result = await syncInbox(OWNER);

    expect(mocks.claimSyncAccount).not.toHaveBeenCalled();
    expect(result.accounts[0].degraded).toMatchObject({
      kind: "corrupt_state",
    });
  });

  it("stops a permanent failure from forcing per-poll Gmail calls but retries it on the backoff schedule", async () => {
    const t0 = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(t0);
    steadyRow({
      lastSyncedAt: t0 - 1_000,
      lastWatchRenewedAt: t0 - HOUR,
      degraded: {
        hydrate: ["bad"],
        verify: [],
        kind: "http_500",
        attempts: { "h:bad": { count: 1, nextAt: t0 + 60_000 } },
      },
    });
    mocks.gmailBatchGetThreads.mockImplementation(
      async (_token: string, requested: string[]) =>
        requested.map((id) => ({
          id,
          data: null,
          error: "HTTP 500 backend",
        })),
    );

    // Polls inside the wait are short-circuited: no claim, no Gmail call.
    await syncInbox(OWNER);
    clock.mockReturnValue(t0 + 30_000);
    await syncInbox(OWNER);
    expect(mocks.claimSyncAccount).not.toHaveBeenCalled();
    expect(mocks.gmailBatchGetThreads).not.toHaveBeenCalled();

    // Once the retry is due the next poll syncs, fails again, and waits longer.
    clock.mockReturnValue(t0 + 61_000);
    await syncInbox(OWNER);
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
    expect(mocks.gmailBatchGetThreads).toHaveBeenCalledTimes(1);
    expect(currentRow.degraded.attempts["h:bad"]).toEqual({
      count: 2,
      nextAt: t0 + 61_000 + 120_000,
    });

    clock.mockReturnValue(t0 + 62_000);
    await syncInbox(OWNER);
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
    clock.mockRestore();
  });

  it("reports the inbox history drain and the push watch from the one status function", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
      historyPending: true,
      archiveHistoryPending: false,
    });
    const { statusFromRow } = await import("./inbox-status.js");

    expect(statusFromRow(currentRow)).toMatchObject({
      state: "initial",
      pushWatch: "active",
    });
    expect(
      statusFromRow({ ...currentRow, historyPending: false }),
    ).toMatchObject({ state: "ready", pushWatch: "active" });
  });

  it("keeps a multi-page history drain non-steady until the last page", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 60_000,
      lastWatchRenewedAt: Date.now() - HOUR,
    });
    // One inbox page per step; the archive stream has nothing to add.
    routeHistory(
      {
        historyId: "600",
        history: [{ id: "510" }],
        nextPageToken: "page-2",
      },
      {
        history: [{ id: "520" }],
        nextPageToken: "page-3",
      },
      { historyId: "700", history: [] },
    );

    const first = await syncInbox(OWNER);
    expect(first.accounts[0].state).toBe("initial");
    expect(currentRow.historyPending).toBe(true);

    // The window has not passed, but the drain is unfinished, so the next poll
    // must read the next page instead of short-circuiting.
    const second = await syncInbox(OWNER);
    expect(second.accounts[0].state).toBe("initial");
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(2);
    expect(currentRow.historyPending).toBe(true);

    const drained = await syncInbox(OWNER);
    expect(drained.accounts[0].state).toBe("ready");
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(3);
    expect(currentRow.historyPending).toBe(false);

    // Once drained the account is steady again and the window applies.
    await syncInbox(OWNER);
    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(3);
  });

  it("refreshes labels on a manual refresh even inside the label TTL", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
      labelsUpdatedAt: Date.now() - 1_000,
    });

    await syncInbox(OWNER, { force: true });

    expect(mocks.gmailListLabels).toHaveBeenCalled();
  });

  it("keeps the label TTL for an unforced sync that must still run", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
      labelsUpdatedAt: Date.now() - 1_000,
    });
    mocks.readInboxPushGeneration.mockResolvedValue(1);

    await syncInbox(OWNER);

    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
    expect(mocks.gmailListLabels).not.toHaveBeenCalled();
  });

  it("lets a manual refresh force a sync inside the window", async () => {
    steadyRow({
      lastSyncedAt: Date.now() - 1_000,
      lastWatchRenewedAt: Date.now() - HOUR,
    });

    await syncInbox(OWNER, { force: true });

    expect(mocks.claimSyncAccount).toHaveBeenCalledTimes(1);
  });
});

describe("syncInboxAccount — managed workspace grant", () => {
  it("syncs a managed-only account by resolving its client through getClientForConnectedAccount(ownerEmail, accountEmail)", async () => {
    mocks.listOAuthAccountsByOwner.mockResolvedValue([]);
    currentRow = baseRow({
      accountEmail: "managed@example.com",
      historyId: "500",
    });
    mocks.getClientForConnectedAccount.mockResolvedValue({
      accessToken: "managed-tok",
      email: "managed@example.com",
    });
    mocks.gmailListHistory.mockResolvedValue({
      historyId: "600",
      history: [],
    });

    const result = await syncInboxAccount(OWNER, "managed@example.com", {
      budgetMs: 5_000,
    });

    expect(result.state).toBe("ready");
    expect(mocks.getClientForConnectedAccount).toHaveBeenCalledWith(
      OWNER,
      "managed@example.com",
    );
  });

  it("fails the account cleanly when neither an OAuth row nor the managed grant resolves a client", async () => {
    currentRow = baseRow({ accountEmail: "managed@example.com" });
    mocks.getClientForConnectedAccount.mockResolvedValue(null);

    const result = await syncInboxAccount(OWNER, "managed@example.com", {
      budgetMs: 5_000,
    });

    expect(result.state).toBe("error");
    expect(result.error).toContain("not connected");
  });

  it("treats the managed account's own sent reply as self even with no per-user OAuth row", async () => {
    mocks.listOAuthAccountsByOwner.mockResolvedValue([]);
    mocks.getConnectedAccountsWithErrors.mockResolvedValue({
      accounts: ["managed@example.com"],
      errors: [],
    });
    currentRow = baseRow({
      accountEmail: "managed@example.com",
      historyId: "500",
    });
    mocks.getClientForConnectedAccount.mockResolvedValue({
      accessToken: "managed-tok",
      email: "managed@example.com",
    });
    mocks.gmailListHistory.mockResolvedValue({
      historyId: "600",
      history: [
        {
          id: "601",
          messagesAdded: [{ message: { id: "t1-m2", threadId: "t1" } }],
        },
      ],
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t1",
        data: {
          id: "t1",
          historyId: "600",
          snippet: "thread snippet",
          messages: [
            {
              id: "t1-m1",
              internalDate: "1700000000000",
              labelIds: ["INBOX"],
              payload: {
                headers: [
                  { name: "From", value: "External <ext@example.com>" },
                  { name: "To", value: "managed@example.com" },
                  { name: "Subject", value: "Hello" },
                ],
              },
            },
            {
              id: "t1-m2",
              internalDate: "1700000005000",
              labelIds: ["INBOX"],
              payload: {
                headers: [
                  { name: "From", value: "Managed <managed@example.com>" },
                  { name: "To", value: "ext@example.com" },
                  { name: "Subject", value: "Re: Hello" },
                ],
              },
            },
          ],
        },
      },
    ]);

    const result = await syncInboxAccount(OWNER, "managed@example.com", {
      budgetMs: 5_000,
    });

    expect(result.state).toBe("ready");
    const upserted = mocks.upsertInboxThreadRows.mock.calls[0][0];
    expect(upserted).toHaveLength(1);
    expect(upserted[0].fromEmail).toBe("ext@example.com");
  });

  it("reads gmailGetProfile before calling gmailListThreads on initial sync so the cursor never moves past missed mail", async () => {
    currentRow = baseRow({
      historyId: null,
      fullSyncHistoryId: null,
      fullSyncPageToken: null,
      labels: null,
      labelsUpdatedAt: null,
    });
    let releaseProfile!: () => void;
    mocks.gmailGetProfile.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          releaseProfile = () => resolve({ historyId: "9001" });
        }),
    );
    mocks.gmailListThreads.mockResolvedValueOnce({
      threads: [],
      nextPageToken: undefined,
    });

    const pending = syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    await vi.waitFor(() => {
      expect(mocks.gmailGetProfile).toHaveBeenCalledTimes(1);
    });
    expect(mocks.gmailListThreads).not.toHaveBeenCalled();

    releaseProfile();
    const result = await pending;
    expect(mocks.gmailListThreads).toHaveBeenCalledTimes(1);
    expect(result.state).toBe("ready");
    expect(currentRow.historyId).toBe("9001");
  });

  it("does not lose inboxCapped when stale label refresh fails alongside a trimmed incremental step", async () => {
    currentRow = baseRow({
      historyId: "1000",
      labelsUpdatedAt: Date.now() - 10 * 60_000,
      inboxCapped: false,
    });
    mocks.gmailListLabels.mockRejectedValueOnce(new Error("labels 503"));
    mocks.gmailListHistory.mockResolvedValueOnce({
      historyId: "1005",
      history: [
        {
          id: "1001",
          messagesAdded: [{ message: { id: "m-cap", threadId: "t-cap" } }],
        },
      ],
    });
    mocks.gmailListHistory.mockResolvedValueOnce({
      historyId: "1005",
      history: [],
    });
    mocks.gmailBatchGetThreads.mockResolvedValueOnce([
      {
        id: "t-cap",
        data: {
          id: "t-cap",
          historyId: "1001",
          snippet: "hi",
          messages: [
            {
              id: "m-cap",
              internalDate: "1700000000000",
              labelIds: ["INBOX"],
              payload: {
                headers: [
                  { name: "From", value: "Peer <peer@example.com>" },
                  { name: "To", value: ACCOUNT },
                  { name: "Subject", value: "Cap test" },
                ],
              },
            },
          ],
        },
      },
    ]);
    mocks.trimInboxThreadRows.mockResolvedValueOnce(1);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(result.state).toBe("error");
    expect(
      mocks.trimInboxThreadRows.mock.calls.length === 0 ||
        currentRow.inboxCapped === true,
    ).toBe(true);
  });

  it("preserves detailed full-sync INBOX label counts after a history 404 restart", async () => {
    currentRow = baseRow({
      historyId: "1000",
      labelsUpdatedAt: Date.now() - 10 * 60_000,
    });
    mocks.gmailListLabels
      .mockResolvedValueOnce({
        labels: [{ id: "INBOX", name: "INBOX" }],
      })
      .mockResolvedValueOnce({
        labels: [{ id: "INBOX", name: "INBOX" }],
      });
    mocks.gmailGetLabel.mockResolvedValueOnce({
      id: "INBOX",
      name: "INBOX",
      threadsTotal: 42,
      threadsUnread: 7,
    });
    mocks.gmailListHistory.mockRejectedValueOnce(
      Object.assign(new Error("Google API error (404): Not Found"), {
        status: 404,
      }),
    );
    mocks.gmailGetProfile.mockResolvedValueOnce({ historyId: "2000" });
    mocks.gmailListThreads.mockResolvedValueOnce({
      threads: [],
      nextPageToken: undefined,
    });
    mocks.countInboxThreads.mockResolvedValueOnce(42);

    const result = await syncInboxAccount(OWNER, ACCOUNT, { budgetMs: 5_000 });
    expect(result.state).toBe("ready");
    const inboxLabel = currentRow.labels?.find(
      (l: { id: string; threadsTotal?: number; threadsUnread?: number }) =>
        l.id === "INBOX",
    );
    expect(inboxLabel?.threadsTotal).toBe(42);
    expect(inboxLabel?.threadsUnread).toBe(7);
  });
});
