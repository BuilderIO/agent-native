import { beforeEach, describe, expect, it, vi } from "vitest";

import { ActionContractError, defineAction } from "../action.js";

const mocks = vi.hoisted(() => ({
  checkWorkspaceAppAccess: vi.fn(),
}));

vi.mock("../org/workspace-app-access.js", () => ({
  checkWorkspaceAppAccess: mocks.checkWorkspaceAppAccess,
  WORKSPACE_APP_ACCESS_UNAVAILABLE: "unavailable",
  WORKSPACE_APP_ACCESS_UNAVAILABLE_MESSAGE:
    "Workspace app access is temporarily unavailable.",
}));

import {
  assertActionAccess,
  checkAction,
  type ActionAccessConfig,
} from "./check-action.js";

describe("checkAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("allows an action with no access contract", async () => {
    await expect(
      checkAction(undefined, {}, { caller: "frontend" }),
    ).resolves.toEqual({
      allowed: true,
      reason: "No action access policy.",
    });
  });

  it("denies an app contract without a resolved app identity", async () => {
    await expect(
      checkAction({ scope: "app" }, {}, { caller: "frontend" }),
    ).resolves.toMatchObject({
      allowed: false,
      reason: "This action has no resolved application identity.",
    });
  });

  it("denies an organization contract without an authenticated member", async () => {
    await expect(
      checkAction({ scope: "org" }, {}, { caller: "frontend" }),
    ).resolves.toMatchObject({
      allowed: false,
      reason: "The caller is not an active member of this organization.",
    });
  });

  it("denies a resource contract without a resource definition", async () => {
    await expect(
      checkAction(
        { scope: "resource" } as ActionAccessConfig,
        {},
        { caller: "frontend" },
      ),
    ).resolves.toEqual({
      allowed: false,
      reason: "This action has an invalid resource access policy.",
    });
  });

  it("enforces a declarative contract before the action body", async () => {
    const action = defineAction({
      description: "Needs an app identity.",
      access: { scope: "app" },
      run: () => "unreachable",
    });
    await expect(action.run({}, { caller: "frontend" })).rejects.toThrow(
      "resolved application identity",
    );
  });

  it("preserves workspace access outages as retryable 503 errors", async () => {
    mocks.checkWorkspaceAppAccess.mockResolvedValue({
      status: "unavailable",
      reason: "a2a-secret-missing",
    });

    await expect(
      checkAction(
        { scope: "app" },
        {},
        {
          caller: "http",
          appId: "calendar",
          userEmail: "member@example.com",
        },
      ),
    ).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
      message: "Workspace app access is temporarily unavailable.",
    });
  });

  it("distinguishes an unavailable workspace from denial before invoking the action", async () => {
    const ctx = {
      caller: "http" as const,
      appId: "calendar",
      userEmail: "member@example.com",
    };
    const run = vi.fn(async () => "unreachable");
    const action = defineAction({
      description: "Check app access",
      access: { scope: "app" },
      run,
    });
    mocks.checkWorkspaceAppAccess.mockResolvedValue({
      status: "unavailable",
      reason: "a2a-secret-missing",
    });
    await expect(
      assertActionAccess({ scope: "app" }, {}, ctx),
    ).rejects.toBeInstanceOf(ActionContractError);
    await expect(action.run({}, ctx)).rejects.toMatchObject({
      statusCode: 503,
      errorCode: "workspace_app_access_unavailable",
      message: "Workspace app access is temporarily unavailable.",
    });
    mocks.checkWorkspaceAppAccess.mockResolvedValue({
      status: "unavailable",
      reason: "access-record-failed",
    });
    await expect(action.run({}, ctx)).rejects.toMatchObject({
      statusCode: 500,
      errorCode: "workspace_app_access_record_failed",
      message: "Workspace app access records require administrator attention.",
    });
    mocks.checkWorkspaceAppAccess.mockResolvedValue(false);
    await expect(action.run({}, ctx)).rejects.toThrow(
      "not available to this organization member",
    );
    expect(run).not.toHaveBeenCalled();
  });
});
