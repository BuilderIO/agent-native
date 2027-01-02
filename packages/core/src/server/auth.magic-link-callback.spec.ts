import { mockEvent } from "h3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { resetAppConfigForTests } from "../app-config/index.js";
import { autoMountAuth } from "./auth.js";

// The addresses the magic-link route hands Better Auth. Whole round trips are
// in better-auth-instance.signup-single-connection.spec.ts. This lives outside
// auth.spec.ts, which imports from templates/, so that it runs in the mutation
// sandbox.

vi.mock("../db/ddl-guard.js", () => ({
  ensureColumnExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExists: vi.fn().mockResolvedValue(undefined),
  ensureIndexExistsConcurrently: vi.fn().mockResolvedValue(undefined),
  ensureTableExists: vi.fn().mockResolvedValue(undefined),
}));

const { signInMagicLink } = vi.hoisted(() => ({
  signInMagicLink: vi.fn(
    async (_input: {
      body: { callbackURL: string; newUserCallbackURL: string };
    }) => ({ status: true }),
  ),
}));

vi.mock("./better-auth-instance.js", () => {
  const api = {
    getSession: vi.fn(async () => null),
    signInEmail: vi.fn(),
    signInMagicLink,
    signUpEmail: vi.fn(),
    signOut: vi.fn(),
  };
  return {
    getBetterAuth: vi.fn(async () => ({ handler: vi.fn(), api })),
    getBetterAuthSync: vi.fn(() => ({ api })),
  };
});

vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({ execute: vi.fn(async () => ({ rows: [] })) }),
  getRefusedLocalDatabaseSource: () => null,
  isLocalDatabase: () => true,
  retryOnDdlRace: (fn: () => Promise<unknown>) => fn(),
}));

describe("magic-link callbacks", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("RESEND_API_KEY", "resend-example-key");
    signInMagicLink.mockClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetAppConfigForTests();
  });

  it("escapes both absolute callbacks once for Better Auth's extra decode", async () => {
    const use = vi.fn<(path: string, handler: unknown) => void>();
    await autoMountAuth({ use } as unknown as Parameters<
      typeof autoMountAuth
    >[0]);
    const path = "/_agent-native/auth/magic-link";
    const handler = use.mock.calls.find((call) => call[0] === path)?.[1] as (
      event: unknown,
    ) => Promise<unknown>;

    await expect(
      handler(
        mockEvent(
          new Request(`http://localhost${path}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
              email: "viewer@example.com",
              callbackURL: "/design/x?note=50%25&b=2",
            }),
          }),
        ),
      ),
    ).resolves.toEqual({ ok: true });

    const [{ body }] = signInMagicLink.mock.calls[0];
    expect(body.callbackURL).toBe("http://localhost/design/x?note=50%2525&b=2");
    expect(body.newUserCallbackURL).toBe(
      "http://localhost/_agent-native/auth/magic-link/new-user?return=%252Fdesign%252Fx%253Fnote%253D50%252525%2526b%253D2",
    );
  });
});
