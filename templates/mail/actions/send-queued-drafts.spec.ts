import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  claimQueuedDraftForSending: vi.fn(),
  listQueuedDrafts: vi.fn(),
  markQueuedDraftSent: vi.fn(),
  matchesApprovedNotice: vi.fn(),
  releaseQueuedDraftClaim: vi.fn(),
  requireQueuedDraft: vi.fn(),
  requiresEmailSendApproval: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("@agent-native/core/server/request-context", () => ({
  matchesApprovedNotice: mocks.matchesApprovedNotice,
}));

vi.mock("../server/lib/automation-settings.js", () => ({
  requiresEmailSendApproval: mocks.requiresEmailSendApproval,
}));

vi.mock("../server/lib/queued-drafts.js", () => ({
  claimQueuedDraftForSending: mocks.claimQueuedDraftForSending,
  listQueuedDrafts: mocks.listQueuedDrafts,
  markQueuedDraftSent: mocks.markQueuedDraftSent,
  releaseQueuedDraftClaim: mocks.releaseQueuedDraftClaim,
  requireQueuedDraft: mocks.requireQueuedDraft,
}));

vi.mock("./send-email.js", () => ({
  default: { run: mocks.sendEmail },
}));

import action from "./send-queued-drafts";

function queuedDraft(id: string, to = `${id}@example.com`) {
  return {
    id,
    to,
    cc: null,
    bcc: null,
    subject: "A queued message",
    body: "Message body",
    accountEmail: null,
    status: "queued",
    updatedAt: 1_000,
  };
}

function sendClaim(id: string, to = `${id}@example.com`) {
  return {
    claimed: true,
    ctx: { orgId: "org-1" },
    draft: queuedDraft(id, to),
    claimId: `claim-${id}`,
    priorStatus: "queued",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requiresEmailSendApproval.mockResolvedValue(false);
  mocks.listQueuedDrafts.mockResolvedValue([]);
  mocks.requireQueuedDraft.mockImplementation(async (id: string) => ({
    draft: queuedDraft(id),
  }));
  mocks.matchesApprovedNotice.mockReturnValue(undefined);
  mocks.markQueuedDraftSent.mockResolvedValue(undefined);
  mocks.releaseQueuedDraftClaim.mockResolvedValue(undefined);
});

describe("send-queued-drafts action", () => {
  it("names the drafts on an A2A approval page and counts the rest", async () => {
    const notice = (args: { id?: string; all?: boolean }) =>
      action.approvalNotice?.(args, {
        caller: "tool",
        networkProtocol: "a2a",
        askedAt: 0,
      });
    const drafts = Array.from({ length: 40 }, (_, index) =>
      queuedDraft(`draft-${index}`),
    );
    mocks.listQueuedDrafts.mockResolvedValue(drafts);
    const all = await notice({ all: true });
    expect(all).toContain("(40 now):");
    expect(all).toContain("To: draft-0@example.com");
    const shown = all?.match(/^To: /gm)?.length ?? 0;
    expect(all).toMatch(new RegExp(`And ${40 - shown} more, not shown here`));
    expect(all).toMatch(
      /Last changed: 1970-01-01 00:00:01\.000 UTC \(version \w+\)$/,
    );

    // Another draft took the place of one that isn't shown.
    mocks.listQueuedDrafts.mockResolvedValue([
      ...drafts.slice(0, -1),
      queuedDraft("draft-40"),
    ]);
    expect(await notice({ all: true })).not.toBe(all);

    mocks.requireQueuedDraft.mockRejectedValue(new Error("no access"));
    await expect(notice({ id: "draft-1" })).rejects.toThrow("no access");
  });

  it("sends only the drafts its approval page showed", async () => {
    const shown = await action.approvalNotice?.(
      { id: "qd-1" },
      { caller: "tool", networkProtocol: "a2a", askedAt: 0 },
    );
    mocks.matchesApprovedNotice.mockImplementation(
      (notice: () => string) => notice() === shown,
    );
    mocks.claimQueuedDraftForSending.mockResolvedValue(sendClaim("qd-1"));

    await action.run({ id: "qd-1" }, { caller: "tool" });
    expect(mocks.claimQueuedDraftForSending).toHaveBeenCalledWith(
      "qd-1",
      1_000,
    );

    // Same subject and recipients, but the draft was edited in between.
    mocks.requireQueuedDraft.mockResolvedValue({
      draft: { ...queuedDraft("qd-1"), updatedAt: 1_001 },
    });
    await expect(
      action.run({ id: "qd-1" }, { caller: "tool" }),
    ).rejects.toMatchObject({
      errorCode: "queued_draft_changed_after_approval",
    });
    expect(mocks.sendEmail).toHaveBeenCalledOnce();
  });

  it("reports a failed send as an action error", async () => {
    mocks.claimQueuedDraftForSending.mockResolvedValueOnce(sendClaim("qd-1"));
    mocks.sendEmail.mockRejectedValueOnce(new Error("Gmail send failed"));

    await expect(
      action.run({ id: "qd-1" }, { caller: "tool" }),
    ).rejects.toMatchObject({
      actionContractError: true,
      errorCode: "queued_draft_send_failed",
      message: "Failed to send queued draft: qd-1: Gmail send failed",
    });

    expect(mocks.releaseQueuedDraftClaim).toHaveBeenCalledWith(
      "qd-1",
      { orgId: "org-1" },
      "claim-qd-1",
      "queued",
    );
    expect(mocks.markQueuedDraftSent).not.toHaveBeenCalled();
  });

  it("keeps per-draft outcomes when an all-send partially succeeds", async () => {
    mocks.listQueuedDrafts.mockResolvedValue([
      queuedDraft("qd-sent", "sent@example.com"),
      queuedDraft("qd-failed", "failed@example.com"),
    ]);
    mocks.claimQueuedDraftForSending.mockImplementation(async (id: string) =>
      sendClaim(
        id,
        id === "qd-sent" ? "sent@example.com" : "failed@example.com",
      ),
    );
    mocks.sendEmail.mockImplementation(async ({ to }: { to: string }) => {
      if (to === "failed@example.com") throw new Error("Gmail send failed");
      return "Email sent successfully (id: gmail-message-1)";
    });
    mocks.markQueuedDraftSent.mockResolvedValue(queuedDraft("qd-sent"));

    const result = await action.run({ all: true }, { caller: "tool" });

    expect(result).toMatchObject({
      sent: [
        { outcome: "sent", id: "qd-sent", sentMessageId: "gmail-message-1" },
      ],
      failed: [{ id: "qd-failed", error: "Gmail send failed" }],
    });
  });
});
