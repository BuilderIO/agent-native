import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockCheck = vi.hoisted(() => vi.fn());
vi.mock("./workspace-app-access.js", () => ({
  checkWorkspaceAppAccess: mockCheck,
}));

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { checkWorkspaceAppAccessForRequest } from "./workspace-app-access-request.js";

function configure(orgCreation: "open" | "closed" | "restricted") {
  resetAppConfigForTests();
  defineAppConfig({
    app: { id: "content", workspaceId: "content" },
    access: { orgCreation },
  });
}

const request = (method: string, path: string) =>
  checkWorkspaceAppAccessForRequest({
    method,
    path,
    email: "owner@example.test",
  });

beforeEach(() => {
  mockCheck.mockReset();
  mockCheck.mockResolvedValue(false);
});

afterEach(() => {
  resetAppConfigForTests();
});

describe("organization creation before the app has an organization", () => {
  it("restricted: leaves the decision to the create route", async () => {
    configure("restricted");
    await expect(request("POST", "/_agent-native/org")).resolves.toBeNull();
    expect(mockCheck).not.toHaveBeenCalled();
  });

  it.each([
    ["GET", "/_agent-native/org"],
    ["POST", "/_agent-native/org/members"],
    ["POST", "/_agent-native/actions/create-organization"],
  ])("restricted: still checks %s %s", async (method, path) => {
    configure("restricted");
    await expect(request(method, path)).resolves.toBe(false);
    expect(mockCheck).toHaveBeenCalledWith("content", {
      email: "owner@example.test",
      orgId: undefined,
    });
  });

  it.each(["open", "closed"] as const)(
    "%s: still checks the create route",
    async (mode) => {
      configure(mode);
      await expect(request("POST", "/_agent-native/org")).resolves.toBe(false);
    },
  );
});
