import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => {
  const state = { rows: [] as unknown[], requestOrgId: "org-b" };
  const chain = {
    from: vi.fn(),
    where: vi.fn(),
    limit: vi.fn(async () => state.rows),
  };
  chain.from.mockReturnValue(chain);
  chain.where.mockReturnValue(chain);
  return {
    state,
    chain,
    resolveAccess: vi.fn(),
    currentAccess: vi.fn((): { authCapability?: string } => ({})),
    isOrgMember: vi.fn(async (..._args: unknown[]) => true),
  };
});

vi.mock("@agent-native/core/org", () => ({
  isOrgMember: (...args: unknown[]) => mocks.isOrgMember(...args),
}));
vi.mock("@agent-native/core/server/request-context", () => ({
  getRequestOrgId: () => mocks.state.requestOrgId,
}));
vi.mock("@agent-native/core/sharing", async (importOriginal) => ({
  roleSatisfies: (
    await importOriginal<typeof import("@agent-native/core/sharing")>()
  ).roleSatisfies,
  currentAccess: mocks.currentAccess,
  resolveAccess: mocks.resolveAccess,
}));
vi.mock("drizzle-orm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("drizzle-orm")>()),
  eq: (left: unknown, right: unknown) => ({ left, right }),
}));
vi.mock("../server/db/index.js", () => ({
  getDb: () => ({ select: () => mocks.chain }),
  schema: { designs: { id: "designs.id", orgId: "designs.orgId" } },
}));

import action from "./get-design-org-switch.js";

const ctx = { userEmail: "m@example.com" };
const run = (c: { userEmail?: string } = ctx) =>
  action.run({ designId: "design_1" }, c as never);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.state.rows = [{ orgId: "org-a" }];
  mocks.state.requestOrgId = "org-b";
  mocks.currentAccess.mockReturnValue({});
  mocks.isOrgMember.mockResolvedValue(true);
  mocks.resolveAccess
    .mockResolvedValueOnce({ role: "viewer" })
    .mockResolvedValueOnce({ role: "editor" });
});

describe("get-design-org-switch", () => {
  it("returns the design's org when switching to it would grant editor", async () => {
    expect(await run()).toEqual({ orgId: "org-a" });
    expect(mocks.isOrgMember).toHaveBeenCalledWith("org-a", "m@example.com");
    expect(mocks.resolveAccess).toHaveBeenLastCalledWith(
      "design",
      "design_1",
      { userEmail: "m@example.com", orgId: "org-a" },
      { skipResourceBody: true },
    );
  });

  it("offers the switch when the caller has no access in the active org", async () => {
    mocks.resolveAccess.mockReset();
    mocks.resolveAccess
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ role: "admin" });
    expect(await run()).toEqual({ orgId: "org-a" });
  });

  it("returns null when switching would still leave a viewer", async () => {
    mocks.resolveAccess.mockReset();
    mocks.resolveAccess.mockResolvedValue({ role: "viewer" });
    expect(await run()).toBeNull();
  });

  it("returns null for a non-member, without resolving access in that org", async () => {
    mocks.isOrgMember.mockResolvedValue(false);
    expect(await run()).toBeNull();
    expect(mocks.resolveAccess).toHaveBeenCalledTimes(1);
  });

  it("returns null for a nonexistent design or one without an org", async () => {
    mocks.state.rows = [];
    expect(await run()).toBeNull();
    mocks.state.rows = [{ orgId: null }];
    expect(await run()).toBeNull();
    expect(mocks.isOrgMember).not.toHaveBeenCalled();
  });

  it("returns null when the design's org is already active", async () => {
    mocks.state.requestOrgId = "org-a";
    expect(await run()).toBeNull();
    expect(mocks.resolveAccess).not.toHaveBeenCalled();
  });

  it("returns null when the caller can already edit", async () => {
    mocks.resolveAccess.mockReset();
    mocks.resolveAccess.mockResolvedValue({ role: "editor" });
    expect(await run()).toBeNull();
    expect(mocks.isOrgMember).not.toHaveBeenCalled();
  });

  it("returns null without a signed-in caller", async () => {
    expect(await run({})).toBeNull();
    expect(mocks.chain.limit).not.toHaveBeenCalled();
  });

  it("returns null for a capability-scoped session", async () => {
    mocks.currentAccess.mockReturnValue({
      authCapability: "capability:visual-edit:design_1",
    });
    expect(await run()).toBeNull();
    expect(mocks.chain.limit).not.toHaveBeenCalled();
  });

  it("lets a membership lookup failure surface as an error", async () => {
    mocks.isOrgMember.mockRejectedValue(new Error("db down"));
    await expect(run()).rejects.toThrow("db down");
  });
});
