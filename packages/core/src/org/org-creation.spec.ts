import type { H3Event } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mockExecute = vi.hoisted(() => vi.fn());
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({ execute: mockExecute }),
}));

const mockGetSession = vi.hoisted(() => vi.fn());
vi.mock("../server/auth.js", () => ({ getSession: mockGetSession }));

import { resetAppConfigForTests } from "../app-config/index.js";
import { ForbiddenError } from "../sharing/errors.js";
import {
  clearOrgCreationPoliciesForTests,
  registerOrgCreationPolicy,
  type OrgCreationDecision,
} from "./org-creation-policies.js";
import {
  assertRestrictedOrgCreationAllowed,
  canCreateOrganization,
} from "./org-creation.js";

const originalEnv = { ...process.env };
const owner = { email: "owner@example.test", emailVerified: true };

function configure(env: Record<string, string>) {
  process.env = { ...originalEnv, ...env };
  resetAppConfigForTests();
}

function policy(id: string, decide: () => unknown) {
  const allow = vi.fn(async () => decide() as OrgCreationDecision);
  registerOrgCreationPolicy({ id, allow });
  return allow;
}

beforeEach(() => {
  configure({ ORG_CREATION: "restricted" });
  mockExecute.mockReset();
  mockGetSession.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  clearOrgCreationPoliciesForTests();
  configure({});
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("restricted organization creation", () => {
  it("lets only bootstrap admins create while no policy is registered", async () => {
    configure({
      ORG_CREATION: "restricted",
      AUTH_BOOTSTRAP_ADMINS: "operator@example.test",
    });
    await expect(
      canCreateOrganization({
        email: "Operator@Example.test",
        emailVerified: true,
      }),
    ).resolves.toBe(true);
    await expect(canCreateOrganization(owner)).resolves.toBe(false);
  });

  it("lets an account the policy allows create", async () => {
    const allow = policy("owners", () => ({ status: "allowed" }));
    await expect(
      canCreateOrganization({ ...owner, email: " Owner@Example.test " }),
    ).resolves.toBe(true);
    expect(allow).toHaveBeenCalledWith({ email: "owner@example.test" });
  });

  it.each([
    ["a refusal", { status: "refused" }],
    ["no opinion", undefined],
  ])("refuses on %s", async (_label, decision) => {
    policy("owners", () => decision);
    await expect(canCreateOrganization(owner)).resolves.toBe(false);
  });

  it("refuses an unconfirmed email without asking, bootstrap admin or not", async () => {
    configure({
      ORG_CREATION: "restricted",
      AUTH_BOOTSTRAP_ADMINS: "operator@example.test",
    });
    const allow = policy("owners", () => ({ status: "allowed" }));
    await expect(
      canCreateOrganization({ ...owner, emailVerified: false }),
    ).resolves.toBe(false);
    await expect(
      canCreateOrganization({ email: "operator@example.test" }),
    ).resolves.toBe(false);
    expect(allow).not.toHaveBeenCalled();
  });

  it("refuses an account without an email", async () => {
    const allow = policy("owners", () => ({ status: "allowed" }));
    await expect(
      canCreateOrganization({ email: null, emailVerified: true }),
    ).resolves.toBe(false);
    await expect(canCreateOrganization({ emailVerified: true })).resolves.toBe(
      false,
    );
    expect(allow).not.toHaveBeenCalled();
  });

  it("names the policy kind when one is registered without an id", () => {
    expect(() =>
      registerOrgCreationPolicy({ id: "", allow: () => undefined }),
    ).toThrow("An organization creation policy needs an id.");
  });

  it.each<[string, () => unknown, boolean]>([
    ["refuses", () => ({ status: "refused" }), false],
    ["has no opinion", () => undefined, false],
    ["fails", () => Promise.reject(new Error("billing is down")), false],
    ["allows", () => ({ status: "allowed" }), true],
  ])(
    "leaves a bootstrap admin to the policy when it %s",
    async (_label, decide, expected) => {
      configure({
        ORG_CREATION: "restricted",
        AUTH_BOOTSTRAP_ADMINS: "operator@example.test",
      });
      const allow = policy("owners", decide);
      await expect(
        canCreateOrganization({
          email: "operator@example.test",
          emailVerified: true,
        }),
      ).resolves.toBe(expected);
      expect(allow).toHaveBeenCalledWith({ email: "operator@example.test" });
    },
  );

  it("returns to bootstrap admins when the last policy is removed", async () => {
    configure({
      ORG_CREATION: "restricted",
      AUTH_BOOTSTRAP_ADMINS: "operator@example.test",
    });
    const operator = { email: "operator@example.test", emailVerified: true };
    const remove = registerOrgCreationPolicy({
      id: "owners",
      allow: () => ({ status: "refused" }),
    });
    await expect(canCreateOrganization(operator)).resolves.toBe(false);
    remove();
    await expect(canCreateOrganization(operator)).resolves.toBe(true);
  });

  it.each<[string, () => unknown]>([
    ["returns a bare true", () => true],
    ["returns the signup policy's status", () => ({ status: "admitted" })],
    ["rejects", () => Promise.reject(new Error("billing is down"))],
    [
      "throws",
      () => {
        throw new Error("billing is down");
      },
    ],
  ])(
    "refuses when a policy %s, whatever another says",
    async (_label, allow) => {
      policy("allows", () => ({ status: "allowed" }));
      registerOrgCreationPolicy({ id: "app", allow: allow as () => undefined });
      await expect(canCreateOrganization(owner)).resolves.toBe(false);
    },
  );

  it("refuses when a policy does not answer in five seconds", async () => {
    vi.useFakeTimers();
    policy("allows", () => ({ status: "allowed" }));
    registerOrgCreationPolicy({
      id: "app",
      allow: () => new Promise(() => {}),
    });
    const allowed = canCreateOrganization(owner);
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(allowed).resolves.toBe(false);
  });
});

describe("organization creation outside restricted mode", () => {
  it("open: any account creates, and no policy is asked", async () => {
    configure({ ORG_CREATION: "open" });
    const allow = policy("owners", () => ({ status: "refused" }));
    await expect(
      canCreateOrganization({ ...owner, emailVerified: false }),
    ).resolves.toBe(true);
    expect(allow).not.toHaveBeenCalled();
  });

  it("closed: refused here, since the bootstrap path owns its one organization", async () => {
    configure({
      ORG_CREATION: "closed",
      AUTH_BOOTSTRAP_ADMINS: "operator@example.test",
    });
    await expect(
      canCreateOrganization({
        email: "operator@example.test",
        emailVerified: true,
      }),
    ).resolves.toBe(false);
  });
});

describe("assertRestrictedOrgCreationAllowed", () => {
  const event = { context: {} } as H3Event;

  it("reads whether the account confirmed its email before asking", async () => {
    mockExecute.mockResolvedValue({ rows: [{ 1: 1 }] });
    const allow = policy("owners", () => ({ status: "allowed" }));
    await expect(
      assertRestrictedOrgCreationAllowed(" Owner@Example.test "),
    ).resolves.toBeUndefined();
    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({ args: ["owner@example.test"] }),
    );
    expect(mockGetSession).not.toHaveBeenCalled();
    expect(allow).toHaveBeenCalledWith({ email: "owner@example.test" });
  });

  it("refuses an account whose email is not confirmed", async () => {
    mockExecute.mockResolvedValue({ rows: [] });
    const allow = policy("owners", () => ({ status: "allowed" }));
    const refused = assertRestrictedOrgCreationAllowed("owner@example.test");
    await expect(refused).rejects.toBeInstanceOf(ForbiddenError);
    await expect(refused).rejects.toThrow(
      "Organization creation is disabled. Ask an administrator for access.",
    );
    expect(allow).not.toHaveBeenCalled();
  });

  it("takes the confirmed email from the request's session without reading the account", async () => {
    mockGetSession.mockResolvedValue({
      email: " Owner@Example.test",
      emailVerified: true,
    });
    const allow = policy("owners", () => ({ status: "allowed" }));

    await expect(
      assertRestrictedOrgCreationAllowed("owner@example.test", event),
    ).resolves.toBeUndefined();
    expect(mockGetSession).toHaveBeenCalledWith(event);
    expect(mockExecute).not.toHaveBeenCalled();
    expect(allow).toHaveBeenCalledWith({ email: "owner@example.test" });
  });

  it("refuses when the request's session has not confirmed the email, whatever the account says", async () => {
    mockGetSession.mockResolvedValue({
      email: "owner@example.test",
      emailVerified: false,
    });
    mockExecute.mockResolvedValue({ rows: [{ 1: 1 }] });
    policy("owners", () => ({ status: "allowed" }));

    await expect(
      assertRestrictedOrgCreationAllowed("owner@example.test", event),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("doesn't lend another account's confirmed session", async () => {
    mockGetSession.mockResolvedValue({
      email: "other@example.test",
      emailVerified: true,
    });
    mockExecute.mockResolvedValue({ rows: [] });
    policy("owners", () => ({ status: "allowed" }));

    await expect(
      assertRestrictedOrgCreationAllowed("owner@example.test", event),
    ).rejects.toBeInstanceOf(ForbiddenError);
    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({ args: ["owner@example.test"] }),
    );
  });

  it("reads the account row when the request has no session", async () => {
    mockGetSession.mockResolvedValue(null);
    mockExecute.mockResolvedValue({ rows: [{ 1: 1 }] });
    policy("owners", () => ({ status: "allowed" }));

    await expect(
      assertRestrictedOrgCreationAllowed("owner@example.test", event),
    ).resolves.toBeUndefined();
    expect(mockExecute).toHaveBeenCalledWith(
      expect.objectContaining({ args: ["owner@example.test"] }),
    );
  });

  it("reads nothing outside restricted mode", async () => {
    configure({ ORG_CREATION: "open" });
    await expect(
      assertRestrictedOrgCreationAllowed("owner@example.test"),
    ).resolves.toBeUndefined();
    expect(mockExecute).not.toHaveBeenCalled();
  });
});
