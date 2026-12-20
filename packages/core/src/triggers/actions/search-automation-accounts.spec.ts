import { beforeEach, describe, expect, it, vi } from "vitest";

const execute = vi.hoisted(() => vi.fn());
vi.mock("../../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({ execute }),
}));

import searchAutomationAccounts from "./search-automation-accounts.js";

const ctx = {
  caller: "frontend" as const,
  userEmail: "owner@example.com",
  orgId: "org-1",
};

describe("search-automation-accounts", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is an authenticated bounded UI-only action", async () => {
    expect(searchAutomationAccounts.agentTool).toBe(false);
    expect(searchAutomationAccounts.http).toEqual({ method: "GET" });
    await expect(
      searchAutomationAccounts.run(
        { query: "al", limit: 10 },
        { caller: "frontend" },
      ),
    ).rejects.toMatchObject({ statusCode: 401 });
    await expect(
      searchAutomationAccounts.run({ query: "a", limit: 10 }, ctx),
    ).rejects.toThrow();
    await expect(
      searchAutomationAccounts.run({ query: "alice", limit: 21 }, ctx),
    ).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
  });

  it("restricts partial matches to active members and escapes wildcards", async () => {
    execute.mockResolvedValueOnce({
      rows: [
        {
          email: "Member@Example.com",
          member_email: "member@example.com",
          name: "Member",
        },
      ],
    });
    await expect(
      searchAutomationAccounts.run({ query: "a%_!", limit: 10 }, ctx),
    ).resolves.toEqual([
      {
        email: "member@example.com",
        name: "Member",
        avatar: null,
        outsideOrganization: false,
      },
    ]);
    const statement = execute.mock.calls[0][0];
    expect(statement.sql).toContain("m.federation_removal_pending_at IS NULL");
    expect(statement.args).toEqual([
      "org-1",
      "%a!%!_!!%",
      "%a!%!_!!%",
      null,
      "a%_!",
      10,
    ]);
  });

  it("allows long complete addresses while keeping partial searches bounded", async () => {
    const email = "a".repeat(60) + "@" + "b".repeat(50) + ".example.com";
    await expect(
      searchAutomationAccounts.run({ query: "a".repeat(101), limit: 10 }, ctx),
    ).rejects.toThrow();
    await expect(
      searchAutomationAccounts.run(
        { query: "a".repeat(321) + "@example.com", limit: 10 },
        ctx,
      ),
    ).rejects.toThrow();
    expect(execute).not.toHaveBeenCalled();
    execute.mockResolvedValueOnce({ rows: [{ email }] });
    await expect(
      searchAutomationAccounts.run({ query: email, limit: 10 }, ctx),
    ).resolves.toEqual([
      { email, name: null, avatar: null, outsideOrganization: true },
    ]);
    expect(execute.mock.calls[0][0].args[3]).toBe(email);
  });

  it("requires an exact email without an organization", async () => {
    const personal = { caller: "frontend" as const, userEmail: ctx.userEmail };
    await expect(
      searchAutomationAccounts.run({ query: "outside", limit: 10 }, personal),
    ).resolves.toEqual([]);
    expect(execute).not.toHaveBeenCalled();
    execute.mockResolvedValueOnce({ rows: [{ email: "outside@example.com" }] });
    await expect(
      searchAutomationAccounts.run(
        { query: "outside@example.com", limit: 10 },
        personal,
      ),
    ).resolves.toEqual([
      {
        email: "outside@example.com",
        name: null,
        avatar: null,
        outsideOrganization: true,
      },
    ]);
    expect(execute.mock.calls[0][0].args[3]).toBe("outside@example.com");
  });

  it("does not accept an organization id from the client", () => {
    expect(
      (
        searchAutomationAccounts.tool.parameters.properties as Record<
          string,
          unknown
        >
      ).orgId,
    ).toBeUndefined();
  });
});
