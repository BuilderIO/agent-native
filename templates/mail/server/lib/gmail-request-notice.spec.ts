import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  executeProviderApiRequest: vi.fn(),
  resolveOAuthAccessToken: vi.fn(),
  getClientForConnectedAccount: vi.fn(),
}));

vi.mock("./provider-api.js", () => ({
  executeProviderApiRequest: mocks.executeProviderApiRequest,
  getMailProviderApiRuntime: () => ({
    resolveOAuthAccessToken: mocks.resolveOAuthAccessToken,
  }),
}));

vi.mock("./google-auth.js", () => ({
  getClientForConnectedAccount: mocks.getClientForConnectedAccount,
}));

import { gmailRequestNotice } from "./gmail-request-notice";

const OWNER = "owner@example.com";

function message(subject: string, from: string) {
  return {
    payload: {
      headers: [
        { name: "From", value: from },
        { name: "subject", value: subject },
      ],
    },
  };
}

function answer(json: unknown, ok = true) {
  return { response: { ok, json } };
}

describe("gmailRequestNotice", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("names the email's subject and sender from the account the write uses", async () => {
    mocks.executeProviderApiRequest.mockResolvedValue(
      answer(
        message("Lunch\n\u202eon Friday", `${"A".repeat(200)} <a@example.com>`),
      ),
    );

    await expect(
      gmailRequestNotice(
        { method: "DELETE", accountId: "work@example.com" },
        ["users", "me", "messages", "abc123"],
        OWNER,
      ),
    ).resolves.toBe(
      `Permanently deletes this email:\n“Lunch on Friday”\nFrom ${"A".repeat(60)}… <a@example.com>`,
    );
    expect(mocks.executeProviderApiRequest).toHaveBeenCalledWith(
      expect.objectContaining({
        provider: "gmail",
        method: "GET",
        path: "/users/me/messages/abc123",
        accountId: "work@example.com",
      }),
    );
  });

  it("names several emails, the ones it can't read, and how many are left", async () => {
    mocks.executeProviderApiRequest.mockImplementation(
      async ({ path }: { path: string }) =>
        path.endsWith("/m2")
          ? answer({ error: { code: 404 } }, false)
          : answer(message(`Subject ${path.at(-1)}`, "a@example.com")),
    );

    const notice = await gmailRequestNotice(
      {
        method: "POST",
        body: JSON.stringify({ ids: ["m1", "m2", "m3", "m4", "m5", "m6"] }),
      },
      ["users", "me", "messages", "batchDelete"],
      OWNER,
    );

    expect(notice).toContain("Permanently deletes 6 emails:\n“Subject 1”");
    expect(notice).toContain("The email with ID m2 couldn't be read");
    expect(notice).toContain("“Subject 5”");
    expect(notice).toMatch(/And 1 more, not shown here\.$/);
    expect(mocks.executeProviderApiRequest).toHaveBeenCalledTimes(5);
  });

  it("shows nothing of a mailbox the person can't open in Mail", async () => {
    mocks.resolveOAuthAccessToken.mockResolvedValue({
      accountId: "someone@example.com",
    });
    mocks.getClientForConnectedAccount.mockResolvedValue(null);

    await expect(
      gmailRequestNotice(
        { method: "POST", connectionId: "connection-1" },
        ["users", "me", "threads", "t1", "trash"],
        OWNER,
      ),
    ).resolves.toContain("a mailbox you can't open in Mail");
    expect(mocks.executeProviderApiRequest).not.toHaveBeenCalled();
  });
});
