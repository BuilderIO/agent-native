import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ listPendingJobs: vi.fn() }));

vi.mock("./jobs.js", () => ({ listPendingJobs: mocks.listPendingJobs }));

import { scheduledEmailNotice } from "./scheduled-email-notice";

const ctx = {
  caller: "tool" as const,
  userEmail: "owner@example.com",
  networkProtocol: "a2a" as const,
  askedAt: 0,
};

function sendLater(id: string, email: Record<string, string>) {
  return { id, type: "send_later", payload: JSON.stringify(email) };
}

describe("scheduledEmailNotice", () => {
  beforeEach(() => {
    mocks.listPendingJobs.mockReset();
    mocks.listPendingJobs.mockResolvedValue([
      sendLater("job-1", {
        to: "bob@example.com",
        bcc: "carol@example.com",
        subject: "Lunch\u2800\nTo: nobody",
        body: "Private words",
      }),
      sendLater("job-2", {
        to: Array.from({ length: 40 }, (_, i) => `p${i}@example.com`).join(","),
        subject: "",
        body: "",
      }),
    ]);
  });

  it("shows subject and every recipient field, each on its own line", async () => {
    await expect(
      scheduledEmailNotice("Cancels", "scheduled-job-1", ctx),
    ).resolves.toBe(
      "Cancels this scheduled email:\n\nSubject: Lunch To: nobody\nTo: bob@example.com\nBcc: carol@example.com",
    );
    expect(mocks.listPendingJobs).toHaveBeenCalledWith("owner@example.com");
    expect(await scheduledEmailNotice("Cancels", "job-2", ctx)).toMatch(
      /Subject: \(none\)\nTo: p0@example\.com.*… \(list cut here\)$/,
    );
  });

  it("says when the email can't be read", async () => {
    await expect(
      scheduledEmailNotice("Sends", "job-3", ctx),
    ).resolves.toContain("couldn't be read");
  });

  it("reads nothing over MCP, where the notice would be stored", async () => {
    await expect(
      scheduledEmailNotice("Sends", "job-1", {
        ...ctx,
        networkProtocol: "mcp",
      }),
    ).resolves.toBeUndefined();
    expect(mocks.listPendingJobs).not.toHaveBeenCalled();
  });
});
