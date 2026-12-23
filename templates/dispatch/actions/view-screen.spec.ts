import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  overview: {} as Record<string, unknown>,
}));

vi.mock("@agent-native/core/application-state", () => ({
  readAppState: vi.fn(async () => ({ view: "approvals" })),
}));

vi.mock("@agent-native/dispatch/actions", () => ({
  dispatchActions: {
    "list-dispatch-overview": { run: async () => mocks.overview },
  },
}));

vi.mock("./list-workspace-connections.js", () => ({
  default: { run: vi.fn() },
}));

import viewScreen from "./view-screen.js";

async function screen() {
  const result = await viewScreen.run({});
  return (typeof result === "string" ? JSON.parse(result) : result) as Record<
    string,
    unknown
  >;
}

describe("Dispatch template view-screen approval policy", () => {
  beforeEach(() => {
    mocks.overview = { counts: {}, vault: {} };
  });

  it("leaves the approval policy out when a member's overview omits it", async () => {
    expect(await screen()).not.toHaveProperty("approvalPolicy");
  });

  it("shows admins the approval policy from the overview", async () => {
    const policy = { enabled: true, approverEmails: ["a@example.com"] };
    mocks.overview = { counts: {}, vault: {}, settings: policy };

    expect((await screen()).approvalPolicy).toEqual(policy);
  });
});
