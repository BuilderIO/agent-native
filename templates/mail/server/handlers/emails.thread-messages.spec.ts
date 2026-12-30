import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const OWNER = "owner@example.test";
const ACCOUNT = "inbox@example.test";

const mocks = vi.hoisted(() => ({
  getClientsWithErrors: vi.fn(),
  getConnectedAccountsWithErrors: vi.fn(),
  gmailGetThread: vi.fn(),
  gmailListLabels: vi.fn(),
  setResponseHeader: vi.fn(),
  setResponseStatus: vi.fn(),
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  createError: (input: unknown) => Object.assign(new Error("h3 error"), input),
  getQuery: () => ({ accountEmail: ACCOUNT }),
  getRouterParam: () => "thread-1",
  getHeader: vi.fn(),
  setResponseHeader: mocks.setResponseHeader,
  setResponseStatus: mocks.setResponseStatus,
}));

vi.mock("@agent-native/core/server", () => ({
  getSession: vi.fn(async () => ({ email: OWNER })),
  readBody: vi.fn(),
  getAppProductionUrl: vi.fn(),
}));

vi.mock("@agent-native/core/oauth-tokens", () => ({
  listOAuthAccountsByOwner: vi.fn(async () => [
    { accountId: ACCOUNT, tokens: {}, displayName: "Inbox" },
  ]),
  setOAuthDisplayName: vi.fn(),
}));

vi.mock("@agent-native/core/settings", () => ({
  getUserSetting: vi.fn(),
  putUserSetting: vi.fn(),
}));

vi.mock("../lib/google-api.js", () => ({
  gmailGetThread: mocks.gmailGetThread,
  gmailListLabels: mocks.gmailListLabels,
  GmailQuotaCooldownError: class GmailQuotaCooldownError extends Error {},
}));

vi.mock("../lib/google-auth.js", () => ({
  isConnected: vi.fn(async () => true),
  getConnectedAccountsWithErrors: mocks.getConnectedAccountsWithErrors,
  getClientsWithErrors: mocks.getClientsWithErrors,
  gmailToEmailMessage: vi.fn((message, accountEmail) => ({
    ...message,
    accountEmail,
  })),
  getAccountDisplayName: vi.fn(() => "Inbox"),
  setAccountDisplayName: vi.fn(),
  invalidateListCacheForOwner: vi.fn(),
  invalidateHistoryCacheForAccount: vi.fn(),
}));

vi.mock("../lib/thread-cache.js", () => ({
  threadMessagesCache: new Map(),
  THREAD_CACHE_TTL: 300_000,
  threadCacheKey: vi.fn(() => "thread-cache-key"),
  invalidateThreadCache: vi.fn(),
}));

import { getThreadMessages } from "./emails.js";

const event = {} as never;

describe("getThreadMessages first load", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.getConnectedAccountsWithErrors.mockResolvedValue({
      accounts: [ACCOUNT],
      errors: [],
    });
    mocks.getClientsWithErrors.mockResolvedValue({
      clients: [{ email: ACCOUNT, accessToken: "token", refreshToken: "" }],
      errors: [],
    });
    mocks.gmailGetThread.mockResolvedValue({
      messages: [{ id: "message-1", date: "2026-12-30T00:00:00.000Z" }],
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("waits for the slower thread read instead of serializing label and thread reads", async () => {
    vi.useFakeTimers();
    mocks.gmailListLabels.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(() => resolve({ labels: [] }), 200);
        }),
    );
    mocks.gmailGetThread.mockImplementation(
      () =>
        new Promise((resolve) => {
          setTimeout(
            () =>
              resolve({
                messages: [
                  { id: "message-1", date: "2026-12-30T00:00:00.000Z" },
                ],
              }),
            300,
          );
        }),
    );

    let settled = false;
    const pending = (getThreadMessages as any)(event).then(
      (result: unknown) => {
        settled = true;
        return result;
      },
    );
    try {
      await vi.advanceTimersByTimeAsync(200);
      expect(mocks.gmailGetThread).toHaveBeenCalledOnce();
      expect(settled).toBe(false);

      await vi.advanceTimersByTimeAsync(100);
      expect(settled).toBe(true);
      await expect(pending).resolves.toMatchObject([
        { id: "message-1", accountEmail: ACCOUNT },
      ]);
    } finally {
      await vi.runAllTimersAsync();
      vi.useRealTimers();
    }
  });
});
