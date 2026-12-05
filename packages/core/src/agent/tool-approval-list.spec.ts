import { beforeEach, describe, expect, it, vi } from "vitest";

const { listAgentToolApprovalPolicies, isNoApprovalsMode } = vi.hoisted(() => ({
  listAgentToolApprovalPolicies: vi.fn(),
  isNoApprovalsMode: vi.fn(),
}));
vi.mock("./tool-approval-store.js", () => ({ listAgentToolApprovalPolicies }));
vi.mock("../approval/no-approvals-mode.js", () => ({ isNoApprovalsMode }));

import { isFrameworkMcpTool } from "../mcp/framework-tools.js";
import type { ActionEntry } from "./production-agent.js";
import {
  createListToolApprovalPoliciesEntry,
  toolApprovalRows,
} from "./tool-approval-list.js";

function entry(
  description: string,
  options: Partial<ActionEntry> & { title?: string } = {},
): ActionEntry {
  const { title, ...rest } = options;
  return {
    tool: {
      description,
      ...(title ? { title } : {}),
      parameters: { type: "object", properties: {} },
    },
    run: async () => null,
    ...rest,
  } as ActionEntry;
}

const actions: Record<string, ActionEntry> = {
  "list-drafts": entry("List drafts."),
  "send-email": entry("Send an email to the people named. It goes out now.", {
    needsApproval: true,
    title: "Send email",
  }),
  "delete-account": entry("Delete the account.", {
    needsApproval: true,
    allowPersistentApproval: false,
  }),
  "update-page": entry("Update a page.", {
    needsApproval: () => true,
    revision: "r2",
  }),
  "archive-thread": entry("Archive a thread.", { needsApproval: false }),
};

describe("toolApprovalRows", () => {
  it("lists only actions that can ask, by title, with their plain description", () => {
    expect(toolApprovalRows(actions, [])).toEqual([
      {
        toolName: "delete-account",
        title: "Delete account",
        description: "Delete the account.",
        asks: "always",
        locked: true,
        choice: "ask",
      },
      {
        toolName: "send-email",
        title: "Send email",
        description: "Send an email to the people named.",
        asks: "always",
        locked: false,
        choice: "ask",
      },
      {
        toolName: "update-page",
        title: "Update page",
        description: "Update a page.",
        asks: "some-calls",
        locked: false,
        choice: "ask",
      },
    ]);
  });

  it("shows Don't ask only where the agent would honor the saved choice", () => {
    const rows = toolApprovalRows(actions, [
      { toolName: "send-email", toolRevision: null, enabled: true },
      { toolName: "delete-account", toolRevision: null, enabled: true },
      { toolName: "update-page", toolRevision: "r1", enabled: true },
    ]);
    const choices = Object.fromEntries(
      rows.map((row) => [row.toolName, row.choice]),
    );
    expect(choices).toEqual({
      "send-email": "dont-ask",
      "delete-account": "ask",
      "update-page": "ask",
    });

    const current = toolApprovalRows(actions, [
      { toolName: "update-page", toolRevision: "r2", enabled: true },
      { toolName: "send-email", toolRevision: null, enabled: false },
    ]);
    expect(
      Object.fromEntries(current.map((row) => [row.toolName, row.choice])),
    ).toMatchObject({ "update-page": "dont-ask", "send-email": "ask" });
  });

  it("cuts a long first sentence", () => {
    const descriptions = toolApprovalRows(
      { "long-one": entry("x".repeat(400), { needsApproval: true }) },
      [],
    ).map((row) => row.description);
    expect(descriptions).toEqual([`${"x".repeat(239)}…`]);
  });
});

describe("list-tool-approval-policies", () => {
  beforeEach(() => {
    listAgentToolApprovalPolicies.mockReset();
    isNoApprovalsMode.mockReset();
  });

  it("is a signed-in browser read that agents and MCP never see", () => {
    const listEntry = createListToolApprovalPoliciesEntry(() => actions);
    expect(listEntry.uiOnly).toBe(true);
    expect(listEntry.requiresSignedInBrowser).toBe(true);
    expect(listEntry.agentTool).toBe(false);
    expect(listEntry.http).toMatchObject({ method: "GET" });
    expect(isFrameworkMcpTool(listEntry)).toBe(true);
  });

  it("reads the caller's own choices in their organization, from the registry at call time", async () => {
    let registry: Record<string, ActionEntry> = {};
    const listEntry = createListToolApprovalPoliciesEntry(() => registry);
    registry = actions;
    listAgentToolApprovalPolicies.mockResolvedValue([
      { toolName: "send-email", toolRevision: null, enabled: true },
    ]);
    isNoApprovalsMode.mockResolvedValue(true);

    const result = await listEntry.run(
      {},
      { caller: "frontend", userEmail: " Owner@Example.com ", orgId: "org-1" },
    );

    expect(listAgentToolApprovalPolicies).toHaveBeenCalledWith({
      ownerEmail: "owner@example.com",
      orgId: "org-1",
    });
    expect(isNoApprovalsMode).toHaveBeenCalledWith(" Owner@Example.com ");
    expect(result.noApprovals).toBe(true);
    expect(
      result.actions.map((row: { toolName: string }) => row.toolName),
    ).toEqual(["delete-account", "send-email", "update-page"]);
    expect(result.actions[1].choice).toBe("dont-ask");
  });

  it("refuses any caller but the app's own UI", async () => {
    const listEntry = createListToolApprovalPoliciesEntry(() => actions);
    await expect(
      listEntry.run({}, { caller: "mcp", userEmail: "owner@example.com" }),
    ).rejects.toMatchObject({ statusCode: 403, errorCode: "ui_only_action" });
    expect(listAgentToolApprovalPolicies).not.toHaveBeenCalled();
  });

  it("refuses a caller with no email", async () => {
    const listEntry = createListToolApprovalPoliciesEntry(() => actions);
    await expect(
      listEntry.run({}, { caller: "frontend" }),
    ).rejects.toMatchObject({ statusCode: 401, errorCode: "unauthorized" });
    expect(listAgentToolApprovalPolicies).not.toHaveBeenCalled();
  });
});
