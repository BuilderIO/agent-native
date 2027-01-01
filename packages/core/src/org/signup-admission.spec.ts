import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const retired = vi.hoisted(() =>
  vi.fn(async (): Promise<number | null> => null),
);
vi.mock("../identity/retired-emails.js", () => ({
  readEmailRetiredAt: retired,
}));

const mockExecute = vi.hoisted(() => vi.fn());
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({ execute: mockExecute }),
}));

import { resetAppConfigForTests } from "../app-config/index.js";
import { AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE } from "../shared/auth-copy.js";
import {
  enforceSignupAdmission,
  INVITE_ONLY_SIGNUP_CODE,
  isSignupAdmitted,
} from "./signup-admission.js";
import {
  clearSignupPoliciesForTests,
  registerSignupAdmission,
  type SignupAdmissionDecision,
} from "./signup-policies.js";

const originalEnv = { ...process.env };

beforeEach(() => {
  resetAppConfigForTests();
  process.env = { ...originalEnv, AUTH_SIGNUP: "invited" };
  mockExecute.mockReset();
});

describe("invite-only signup admission", () => {
  it("keeps retired addresses unavailable even for open signup", async () => {
    process.env.AUTH_SIGNUP = "open";
    retired.mockResolvedValueOnce(123);
    await expect(
      enforceSignupAdmission({
        email: "old@example.test",
        emailVerified: true,
      }),
    ).rejects.toMatchObject({
      status: "FORBIDDEN",
      message: "SIGNUP_UNAVAILABLE",
    });
  });

  it.each(["i32537slides@maildrop.cc", "x@rotating.mailinator.com"])(
    "refuses a throwaway inbox (%s) even for open signup",
    async (email) => {
      process.env.AUTH_SIGNUP = "open";
      await expect(
        enforceSignupAdmission({ email, emailVerified: true }),
      ).rejects.toMatchObject({
        status: "FORBIDDEN",
        message: "SIGNUP_UNAVAILABLE",
      });
    },
  );

  it("allows a pending invitation regardless of email case", async () => {
    mockExecute.mockResolvedValueOnce({ rows: [{ 1: 1 }] });

    await expect(
      enforceSignupAdmission({ email: "Jane@Company.test" }),
    ).resolves.toBeUndefined();
    expect(mockExecute.mock.calls[0]?.[0]).toMatchObject({
      args: ["jane@company.test"],
    });
  });

  it("allows verified users from an allowed org domain through the shared create hook", async () => {
    mockExecute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ 1: 1 }] });

    await expect(
      enforceSignupAdmission({
        email: "social@company.test",
        emailVerified: true,
      }),
    ).resolves.toBeUndefined();
    expect(mockExecute.mock.calls[1]?.[0]).toMatchObject({
      args: ["company.test"],
    });
  });

  it("allows configured bootstrap admins without querying org tables", async () => {
    process.env.AUTH_BOOTSTRAP_ADMINS = "Admin@Company.test";

    await expect(
      isSignupAdmitted({ email: "admin@company.test" }),
    ).resolves.toBe(true);
    expect(mockExecute).not.toHaveBeenCalled();
  });

  it("rejects unverified domain matches and unknown social signups with a typed error", async () => {
    mockExecute
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] });

    await expect(
      enforceSignupAdmission({
        email: "unknown@company.test",
        emailVerified: false,
      }),
    ).rejects.toMatchObject({ message: INVITE_ONLY_SIGNUP_CODE });
  });
});

describe("deployment email domain restriction", () => {
  it.each([
    "outside@example.test",
    "person@builder.io.attacker.test",
    "person@sub.builder.io",
  ])("rejects %s even with open signup", async (email) => {
    process.env.AUTH_SIGNUP = "open";
    process.env.AUTH_ALLOWED_EMAIL_DOMAINS = "builder.io";
    // A domain refusal now carries its own typed code so the message can name
    // the admitted domains instead of the generic invite-only copy.
    await expect(
      enforceSignupAdmission({ email, emailVerified: true }),
    ).rejects.toMatchObject({
      message: AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE,
    });
    expect(mockExecute).not.toHaveBeenCalled();
  });
  it("admits a verified exact-domain account", async () => {
    process.env.AUTH_SIGNUP = "open";
    process.env.AUTH_ALLOWED_EMAIL_DOMAINS = "builder.io";
    await expect(
      enforceSignupAdmission({
        email: "Person@Builder.io",
        emailVerified: true,
      }),
    ).resolves.toBeUndefined();
  });
  it("refuses an unverified allowed-domain claim", async () => {
    process.env.AUTH_SIGNUP = "open";
    process.env.AUTH_ALLOWED_EMAIL_DOMAINS = "builder.io";
    await expect(
      enforceSignupAdmission({
        email: "person@builder.io",
        emailVerified: false,
      }),
    ).rejects.toMatchObject({ message: "SIGNUP_VERIFIED_EMAIL_REQUIRED" });
  });
});

describe("app signup policies", () => {
  const person = { email: "person@example.test", emailVerified: true };
  const policy = (id: string, decide: () => unknown) => {
    const admit = vi.fn(async () => decide() as SignupAdmissionDecision);
    registerSignupAdmission({ id, admit });
    return admit;
  };
  const invitation = (rows: unknown[]) =>
    mockExecute.mockResolvedValue({ rows });

  beforeEach(() => {
    process.env.AUTH_SIGNUP = "app";
    invitation([]);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    clearSignupPoliciesForTests();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("refuses everyone until a policy is registered, invited or not", async () => {
    invitation([{ 1: 1 }]);
    await expect(isSignupAdmitted(person)).resolves.toBe(false);
  });

  it("admits a person the policy admits", async () => {
    policy("app", () => ({ status: "admitted" }));
    await expect(enforceSignupAdmission(person)).resolves.toBeUndefined();
  });

  it.each([
    ["a refusal", { status: "refused" }],
    ["no opinion", undefined],
  ])("refuses on %s", async (_label, decision) => {
    policy("app", () => decision);
    await expect(enforceSignupAdmission(person)).rejects.toMatchObject({
      message: INVITE_ONLY_SIGNUP_CODE,
    });
  });

  it.each<[string, () => unknown]>([
    ["returns null", () => null],
    ["returns a bare true", () => true],
    ["returns an unknown status", () => ({ status: "allowed" })],
    ["rejects", () => Promise.reject(new Error("enrollment store is down"))],
    [
      "throws",
      () => {
        throw new Error("enrollment store is down");
      },
    ],
  ])(
    "refuses when a policy %s, whatever another says",
    async (_label, admit) => {
      policy("admits", () => ({ status: "admitted" }));
      registerSignupAdmission({ id: "app", admit: admit as () => undefined });
      await expect(isSignupAdmitted(person)).resolves.toBe(false);
    },
  );

  it("refuses when a policy does not answer in five seconds, whatever another says", async () => {
    vi.useFakeTimers();
    policy("admits", () => ({ status: "admitted" }));
    registerSignupAdmission({ id: "app", admit: () => new Promise(() => {}) });
    const admitted = isSignupAdmitted(person);
    await vi.advanceTimersByTimeAsync(5_000);
    await expect(admitted).resolves.toBe(false);
  });

  it.each([
    ["first", ["refused", "admitted"]],
    ["last", ["admitted", "refused"]],
  ])("refuses when the %s of two policies refuses", async (_label, answers) => {
    answers.forEach((status, index) => policy(`p${index}`, () => ({ status })));
    await expect(isSignupAdmitted(person)).resolves.toBe(false);
  });

  it("admits when one policy admits and another has no opinion", async () => {
    policy("silent", () => undefined);
    policy("app", () => ({ status: "admitted" }));
    await expect(isSignupAdmitted(person)).resolves.toBe(true);
  });

  it("tells the policy what the framework knows about the person", async () => {
    invitation([{ 1: 1 }]);
    const admit = policy("app", () => undefined);
    await isSignupAdmitted({ email: " Person@Example.test " });
    expect(admit).toHaveBeenCalledWith({
      email: "person@example.test",
      emailVerified: false,
      hasPendingInvitation: true,
    });

    invitation([]);
    await isSignupAdmitted(person);
    expect(admit).toHaveBeenLastCalledWith({
      email: "person@example.test",
      emailVerified: true,
      hasPendingInvitation: false,
    });
  });

  it("admits a bootstrap admin without asking, so an owner is never locked out", async () => {
    process.env.AUTH_BOOTSTRAP_ADMINS = "owner@example.test";
    const admit = policy("app", () => ({ status: "refused" }));
    await expect(
      isSignupAdmitted({ email: "Owner@Example.test" }),
    ).resolves.toBe(true);
    expect(admit).not.toHaveBeenCalled();
  });

  it("checks the deployment's email domains before asking", async () => {
    process.env.AUTH_ALLOWED_EMAIL_DOMAINS = "builder.io";
    const admit = policy("app", () => ({ status: "admitted" }));
    await expect(enforceSignupAdmission(person)).rejects.toMatchObject({
      message: AUTH_SIGNUP_DOMAIN_NOT_ALLOWED_CODE,
    });
    expect(admit).not.toHaveBeenCalled();
  });

  it("leaves SCIM provisioning to the identity provider", async () => {
    process.env.AUTH_SCIM = "1";
    const admit = policy("app", () => ({ status: "refused" }));
    await expect(
      enforceSignupAdmission(person, { path: "/scim/v2/Users" }),
    ).resolves.toBeUndefined();
    expect(admit).not.toHaveBeenCalled();
  });

  describe("outside app mode", () => {
    it("open signup: no policy means no database read", async () => {
      process.env.AUTH_SIGNUP = "open";
      await expect(isSignupAdmitted(person)).resolves.toBe(true);
      expect(mockExecute).not.toHaveBeenCalled();
    });

    it.each([
      ["has no opinion", undefined, true],
      ["admits", { status: "admitted" }, true],
      ["refuses", { status: "refused" }, false],
    ])("open signup: a policy that %s", async (_label, decision, admitted) => {
      process.env.AUTH_SIGNUP = "open";
      policy("app", () => decision);
      await expect(isSignupAdmitted(person)).resolves.toBe(admitted);
    });

    it("open signup: a policy that throws refuses", async () => {
      process.env.AUTH_SIGNUP = "open";
      policy("app", () => {
        throw new Error("enrollment store is down");
      });
      await expect(isSignupAdmitted(person)).resolves.toBe(false);
    });

    it("invited signup: a policy cannot admit someone who was not invited", async () => {
      process.env.AUTH_SIGNUP = "invited";
      const admit = policy("app", () => ({ status: "admitted" }));
      await expect(isSignupAdmitted(person)).resolves.toBe(false);
      expect(admit).not.toHaveBeenCalled();
    });

    it("invited signup: a policy with no opinion leaves an invitation standing", async () => {
      process.env.AUTH_SIGNUP = "invited";
      invitation([{ 1: 1 }]);
      policy("app", () => undefined);
      await expect(isSignupAdmitted(person)).resolves.toBe(true);
    });

    it("invited signup: a policy can refuse someone who was", async () => {
      process.env.AUTH_SIGNUP = "invited";
      invitation([{ 1: 1 }]);
      const admit = policy("app", () => ({ status: "refused" }));
      await expect(isSignupAdmitted(person)).resolves.toBe(false);
      expect(admit).toHaveBeenCalledWith(
        expect.objectContaining({ hasPendingInvitation: true }),
      );
    });
  });

  it("keeps one policy per id and lets its owner remove it", async () => {
    const admit = vi.fn(() => ({ status: "admitted" as const }));
    const mine = { id: "app", admit };
    const remove = registerSignupAdmission(mine);
    registerSignupAdmission(mine);
    const registerAnother = () => registerSignupAdmission({ id: "app", admit });
    process.env.NODE_ENV = "production";
    expect(registerAnother).toThrow(/already registered/);
    delete process.env.NODE_ENV;
    expect(registerAnother).toThrow(/already registered/);
    expect(() => registerSignupAdmission({ id: "", admit })).toThrow(/id/);

    await expect(isSignupAdmitted(person)).resolves.toBe(true);
    expect(admit).toHaveBeenCalledTimes(1);

    remove();
    await expect(isSignupAdmitted(person)).resolves.toBe(false);
  });

  it("takes the newer policy when a dev reload registers it again", async () => {
    process.env.NODE_ENV = "development";
    const older = vi.fn(() => ({ status: "refused" as const }));
    const newer = vi.fn(() => ({ status: "admitted" as const }));
    const removeOlder = registerSignupAdmission({ id: "app", admit: older });
    registerSignupAdmission({ id: "app", admit: newer });
    removeOlder();

    await expect(isSignupAdmitted(person)).resolves.toBe(true);
    expect(older).not.toHaveBeenCalled();
    expect(newer).toHaveBeenCalledTimes(1);
  });
});
