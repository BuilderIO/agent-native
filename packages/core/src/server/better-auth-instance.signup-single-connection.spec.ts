import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";

import {
  SINGLE_CONNECTION_NEON_URL,
  createSingleConnectionNeonPool,
} from "../db/test-single-connection-neon-pool.js";
import { ORG_MIGRATIONS } from "../org/migrations.js";
import { BETTER_AUTH_MIGRATIONS } from "./better-auth-migrations.js";
import {
  EMAIL_AUTH_LINK_LANDING_PATH,
  emailAuthLinkFields,
} from "./email-auth-links.js";

async function bootSignUp(env: Record<string, string>) {
  vi.stubEnv("DATABASE_URL", SINGLE_CONNECTION_NEON_URL);
  vi.stubEnv("AWS_LAMBDA_FUNCTION_NAME", "register-single-connection-test");
  vi.stubEnv("DB_OP_TIMEOUT_MS", "250");
  vi.stubEnv("BETTER_AUTH_SECRET", "s".repeat(48));
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);

  const { pool, pglite, stats } = await createSingleConnectionNeonPool();
  for (const entry of BETTER_AUTH_MIGRATIONS) {
    const sql = typeof entry.sql === "string" ? entry.sql : entry.sql.postgres;
    if (sql) await pglite.exec(sql);
  }
  for (const entry of ORG_MIGRATIONS) await pglite.exec(entry.sql);

  const { getRuntimeDatabaseUrl, sharedDbPool } =
    await import("../db/client.js");
  sharedDbPool(
    "neon",
    getRuntimeDatabaseUrl("pglite:./data/pglite"),
    () => pool,
  );
  const { getBetterAuth } = await import("./better-auth-instance.js");
  return { auth: await getBetterAuth(), pglite, stats };
}

async function bootWorkerAuthDatabase() {
  vi.stubEnv("DATABASE_URL", SINGLE_CONNECTION_NEON_URL);
  vi.stubEnv("DB_OP_TIMEOUT_MS", "250");
  vi.stubGlobal("__cf_env", {});

  const { pool, stats } = await createSingleConnectionNeonPool();
  const { getRuntimeDatabaseUrl, sharedDbPool } =
    await import("../db/client.js");
  const url = getRuntimeDatabaseUrl("pglite:./data/pglite");
  const poolFacade = sharedDbPool("neon", url, () => pool);

  const { buildDatabaseConfig } = await import("./better-auth-instance.js");

  return { buildDatabaseConfig, pool, poolFacade, stats, url };
}

async function mountAuthHandlers() {
  const app = { use: vi.fn() };
  const { autoMountAuth } = await import("./auth.js");
  await autoMountAuth(app as unknown as Parameters<typeof autoMountAuth>[0]);
  return (path: string) => {
    const handler: unknown = app.use.mock.calls.find(
      (call) => call[0] === path,
    )?.[1];
    if (typeof handler !== "function") {
      throw new Error(`${path} was not mounted.`);
    }
    return handler as (event: unknown) => Promise<unknown>;
  };
}

async function mountEmailAuthLandingHandler() {
  return (await mountAuthHandlers())(EMAIL_AUTH_LINK_LANDING_PATH);
}

function createEmailAuthEvent(request: Request): any {
  const url = new URL(request.url);
  const path = `${url.pathname}${url.search}`;
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("host", url.host);
  const requestWithHost = new Request(request, { headers: requestHeaders });
  const headers = Object.fromEntries(requestHeaders.entries());
  return {
    req: requestWithHost,
    url,
    path,
    headers: requestHeaders,
    context: {},
    res: { headers: new Headers(), status: 200 },
    node: {
      req: { url: path, method: request.method, headers },
      res: {
        setHeader: vi.fn(),
        getHeader: vi.fn(),
        appendHeader: vi.fn(),
      },
    },
  };
}

function createEmailAuthPostRequest(
  url: URL,
  fields: Record<string, string>,
): Request {
  return new Request(`${url.origin}${url.pathname}`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(fields),
  });
}

// signUpEmail runs its whole body inside one Better Auth transaction. On a
// one-connection pool that transaction holds the only connection, so any
// callback inside it that opens a second handle (getDbExec(), getDb()) waits
// for a connection its own transaction never releases: 3 acquire timeouts, then
// a 500 (production saw 3 x 15s).
describe("password sign-up on a one-connection Neon pool", () => {
  afterEach(async () => {
    const { closeDbExec } = await import("../db/client.js");
    await closeDbExec();
    vi.doUnmock("drizzle-orm/neon-serverless");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("creates the user and session, checking the required auth provider inside the transaction", async () => {
    const { auth, pglite, stats } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "0",
    });

    const result = await auth.api.signUpEmail({
      body: {
        email: "new-user@example.test",
        password: "correct-horse-battery",
        name: "new-user",
      },
      headers: new Headers({ "user-agent": "vitest" }),
    });

    expect(result.user.email).toBe("new-user@example.test");
    expect((await pglite.query(`SELECT email FROM "user"`)).rows).toEqual([
      { email: "new-user@example.test" },
    ]);
    expect((await pglite.query(`SELECT id FROM "session"`)).rows).toHaveLength(
      1,
    );
    expect(stats.maxWaiting).toBe(0);
  });

  it("asks the app's signup policy inside the transaction, and creates nothing for a person it refuses", async () => {
    const { auth, pglite, stats } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "0",
      AUTH_SIGNUP: "app",
    });
    await pglite.exec(`CREATE TABLE paid_customers (email TEXT PRIMARY KEY)`);
    await pglite.exec(
      `INSERT INTO paid_customers VALUES ('paid@example.test')`,
    );
    const { getDbExec } = await import("../db/client.js");
    const { clearSignupPoliciesForTests, registerSignupAdmission } =
      await import("../org/signup-policies.js");
    onTestFinished(() => clearSignupPoliciesForTests());
    registerSignupAdmission({
      id: "paid-customers",
      admit: async ({ email }) => {
        const { rows } = await getDbExec().execute({
          sql: `SELECT 1 FROM paid_customers WHERE email = ?`,
          args: [email],
        });
        return { status: rows.length > 0 ? "admitted" : "refused" };
      },
    });
    const signUp = (email: string) =>
      auth.api.signUpEmail({
        body: { email, password: "correct-horse-battery", name: "customer" },
      });

    await expect(signUp("stranger@example.test")).rejects.toMatchObject({
      message: "INVITE_ONLY",
    });
    await expect(signUp("paid@example.test")).resolves.toMatchObject({
      user: { email: "paid@example.test" },
    });

    expect((await pglite.query(`SELECT email FROM "user"`)).rows).toEqual([
      { email: "paid@example.test" },
    ]);
    expect(stats.maxWaiting).toBe(0);
  });

  it.each(["provider rejection", "network failure"])(
    "rejects verification signup on %s and permits a successful retry",
    async (failure) => {
      const fetchMock = vi.fn(async () => {
        if (failure === "network failure") throw new TypeError("fetch failed");
        return new Response(JSON.stringify({ message: "API key is invalid" }), {
          status: 401,
        });
      });
      vi.stubGlobal("fetch", fetchMock);
      const { auth, pglite, stats } = await bootSignUp({
        AUTH_REQUIRE_EMAIL_VERIFICATION: "1",
        RESEND_API_KEY: "re_test_not_a_real_key",
        EMAIL_FROM: "Test <test@example.test>",
        APP_URL: "https://auth.example.test",
      });
      const signup = () =>
        auth.api.signUpEmail({
          body: {
            email: "delivery+qa@example.test",
            password: "correct-horse-battery",
            name: "delivery",
          },
        });
      const expireVerificationCooldown = () =>
        pglite.exec("UPDATE email_log SET created_at = 0");

      await expect(signup()).rejects.toThrow();
      expect((await pglite.query('SELECT id FROM "user"')).rows).toHaveLength(
        0,
      );
      expect(
        (await pglite.query('SELECT id FROM "session"')).rows,
      ).toHaveLength(0);

      fetchMock.mockImplementation(
        async () =>
          new Response(JSON.stringify({ id: "email_retry" }), { status: 200 }),
      );
      await expect(signup()).resolves.toMatchObject({
        user: { email: "delivery+qa@example.test", emailVerified: false },
        token: null,
      });
      expect((await pglite.query('SELECT email FROM "user"')).rows).toEqual([
        { email: "delivery+qa@example.test" },
      ]);
      fetchMock.mockImplementation(
        async () =>
          new Response(JSON.stringify({ message: "API key is invalid" }), {
            status: 401,
          }),
      );
      await expect(
        auth.api.sendVerificationEmail({
          body: { email: "delivery+qa@example.test" },
        }),
      ).rejects.toThrow();
      await expireVerificationCooldown();
      await expect(signup()).rejects.toThrow();
      await pglite.exec('UPDATE "user" SET email_verified = TRUE');
      await expect(signup()).rejects.toThrow();
      expect(
        (await pglite.query('SELECT email_verified FROM "user"')).rows,
      ).toEqual([{ email_verified: true }]);
      fetchMock.mockImplementation(
        async () =>
          new Response(JSON.stringify({ id: "email_resend" }), { status: 200 }),
      );
      await expect(
        auth.api.sendVerificationEmail({
          body: { email: "delivery+qa@example.test" },
        }),
      ).resolves.toEqual({ status: true });
      const sendsBeforeRetry = fetchMock.mock.calls.length;
      await expireVerificationCooldown();
      await expect(signup()).resolves.toMatchObject({ token: null });
      expect(fetchMock).toHaveBeenCalledTimes(sendsBeforeRetry + 1);
      // Log schema introspection queues one query before signup's transaction.
      expect(stats.maxWaiting).toBeLessThanOrEqual(1);
    },
  );

  it.each([
    ["application/json", false],
    ["application/x-www-form-urlencoded", true],
    ["Application/X-WWW-Form-Urlencoded; charset=UTF-8", true],
    ["application/json; profile=application/x-www-form-urlencoded", false],
  ])(
    "keeps new and existing verification signup responses consistent for %s",
    async (contentType, formEncoded) => {
      const fetchMock = vi.fn(
        async (_input: unknown, _init?: RequestInit) =>
          new Response(JSON.stringify({ id: "email_http" }), { status: 200 }),
      );
      vi.stubGlobal("fetch", fetchMock);
      const { auth, pglite } = await bootSignUp({
        AUTH_REQUIRE_EMAIL_VERIFICATION: "1",
        RESEND_API_KEY: "re_test_not_a_real_key",
        EMAIL_FROM: "Test <test@example.test>",
        APP_URL: "https://auth.example.test",
      });
      const signup = (email = "http-signup@example.test") => {
        const body = {
          email,
          password: "correct-horse-battery",
          name: "http-signup",
          callbackURL: "https://auth.example.test/after-signup",
        };
        return auth.handler(
          new Request(
            "https://auth.example.test/_agent-native/auth/ba/sign-up/email",
            {
              method: "POST",
              headers: {
                "content-type": contentType,
                origin: "https://auth.example.test",
              },
              body: formEncoded
                ? new URLSearchParams(body)
                : JSON.stringify(body),
            },
          ),
        );
      };

      const expireVerificationCooldown = () =>
        pglite.exec("UPDATE email_log SET created_at = 0");

      expect((await signup()).status).toBe(200);
      await expireVerificationCooldown();
      expect((await signup()).status).toBe(200);
      await pglite.exec('UPDATE "user" SET email_verified = TRUE');
      const accounts = (await pglite.query("SELECT id, password FROM account"))
        .rows;
      await expireVerificationCooldown();
      expect((await signup()).status).toBe(200);
      expect(fetchMock).toHaveBeenCalledTimes(3);
      for (const [, init] of fetchMock.mock.calls) {
        const payload = JSON.parse(String(init?.body)) as { html: string };
        const href = payload.html.match(
          /href="([^"]*email-link\/landing[^"]*)"/,
        )?.[1];
        expect(href).toBeTruthy();
        const landingURL = new URL(href!.replaceAll("&amp;", "&"));
        expect(landingURL.searchParams.get("callbackURL")).toBe(
          "https://auth.example.test/after-signup",
        );
      }

      fetchMock.mockImplementation(
        async () =>
          new Response(JSON.stringify({ message: "API key is invalid" }), {
            status: 401,
          }),
      );
      await expireVerificationCooldown();
      const existingFailure = await signup();
      const newFailure = await signup("new-http-signup@example.test");
      expect(existingFailure.status).toBe(500);
      expect(newFailure.status).toBe(existingFailure.status);
      expect(
        (await pglite.query("SELECT id, password FROM account")).rows,
      ).toEqual(accounts);
      expect(
        (await pglite.query('SELECT email, email_verified FROM "user"')).rows,
      ).toEqual([{ email: "http-signup@example.test", email_verified: true }]);
      expect(
        (await pglite.query('SELECT id FROM "session"')).rows,
      ).toHaveLength(0);
    },
  );

  it("mails an existing account once per cooldown with a direct caller's callback URL", async () => {
    let pglite!: Awaited<ReturnType<typeof bootSignUp>>["pglite"];
    const advisoryLocksDuringDelivery: number[] = [];
    const fetchMock = vi.fn(async (_input: unknown, _init?: RequestInit) => {
      // PGlite is one session, so this read sees the delivering transaction's
      // locks; a concurrent signup on a real pool would wait on them.
      const locks = await pglite.query(
        "SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND granted",
      );
      advisoryLocksDuringDelivery.push(locks.rows.length);
      return new Response(JSON.stringify({ id: "email_direct" }), {
        status: 200,
      });
    });
    vi.stubGlobal("fetch", fetchMock);
    const booted = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "1",
      RESEND_API_KEY: "re_test_not_a_real_key",
      EMAIL_FROM: "Test <test@example.test>",
      APP_URL: "https://auth.example.test",
    });
    const { auth } = booted;
    pglite = booted.pglite;
    const callbackURL = "https://auth.example.test/after-signup";
    const signup = (requestCallbackURL = callbackURL) =>
      auth.api.signUpEmail({
        body: {
          email: "direct-signup@example.test",
          password: "correct-horse-battery",
          name: "direct-signup",
          callbackURL: requestCallbackURL,
        },
      });
    const deliveredCallbackURL = (call: number) => {
      const payload = JSON.parse(
        String(fetchMock.mock.calls[call]?.[1]?.body),
      ) as { html: string };
      const href = payload.html.match(
        /href="([^"]*email-link\/landing[^"]*)"/,
      )?.[1];
      expect(href).toBeTruthy();
      return new URL(href!.replaceAll("&amp;", "&")).searchParams.get(
        "callbackURL",
      );
    };

    await signup();
    await signup();
    await signup();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await pglite.exec("UPDATE email_log SET created_at = 0");
    await signup();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(deliveredCallbackURL(1)).toBe(callbackURL);
    expect(advisoryLocksDuringDelivery).toEqual([0, 1]);
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
    }
    expect(
      (
        await pglite.query(
          "SELECT 1 FROM pg_locks WHERE locktype = 'advisory' AND granted",
        )
      ).rows,
    ).toHaveLength(0);

    await pglite.exec("UPDATE email_log SET created_at = 0");
    await signup("");
    expect(deliveredCallbackURL(2)).toBe("/");
  });

  it("detects sibling Drizzle queries inside a Better Auth Worker transaction", async () => {
    const { buildDatabaseConfig, pool, poolFacade, stats, url } =
      await bootWorkerAuthDatabase();
    const { runWithRequestDbPoolScope } =
      await import("../db/request-pool-context.js");
    const { resolveSharedDbPool } = await import("../db/client.js");
    const { buildResilientNeonPool } = await import("../db/create-get-db.js");
    const { DbPoolSelfDeadlockError } =
      await import("../db/pool-self-deadlock.js");
    const db = {
      transaction: async (run: (transaction: any) => unknown) => {
        const client = await pool.connect();
        try {
          return await run({
            execute: async () => ({ rows: [], rowCount: 0 }),
            session: {},
          });
        } finally {
          client.release();
        }
      },
    };
    vi.doMock("drizzle-orm/neon-serverless", () => ({
      drizzle: () => db,
    }));

    await runWithRequestDbPoolScope(true, undefined, async () => {
      const adapterFactory = (await buildDatabaseConfig()) as any;
      const adapter = adapterFactory({});
      const siblingPool = buildResilientNeonPool(poolFacade, () =>
        resolveSharedDbPool("neon", url, poolFacade),
      );

      const startedAt = Date.now();
      const failure = await adapter.options.adapterConfig
        .transaction(async () => siblingPool.query("SELECT 2"))
        .then(
          () => undefined,
          (error: unknown) => error,
        );

      expect(failure).toBeInstanceOf(DbPoolSelfDeadlockError);
      expect(Date.now() - startedAt).toBeLessThan(200);
      expect(stats.maxWaiting).toBe(0);
      expect(pool.options.max).toBe(1);
    });
  });

  // With verification required, signUpEmail creates no session and awaits
  // sendVerificationEmail inside the transaction. sendEmail then records the
  // send in email_log through getDbExec(). recordEmailSend swallows its own
  // failure, so on an unscoped handle the sign-up still "works" until the
  // server drops the idle transaction and COMMIT fails.
  it("completes email verification after a scanner-shaped GET", async () => {
    const fetchMock = vi.fn(
      async (_input: unknown, _init?: RequestInit) =>
        new Response(JSON.stringify({ id: "email_1" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auth, pglite, stats } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "1",
      NODE_ENV: "production",
      RESEND_API_KEY: "re_test_not_a_real_key",
      EMAIL_FROM: "Test <test@example.test>",
      APP_URL: "https://design.example.test",
      VITE_APP_BASE_PATH: "/workspace",
      AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: "/_platform",
      BETTER_AUTH_TRUSTED_ORIGINS: "https://workspace.example.test",
    });
    const callbackURL = "https://workspace.example.test/after-auth";

    const { registerTrackingProvider, unregisterTrackingProvider } =
      await import("../tracking/index.js");
    const track = vi.fn();
    const providerName = "email-verification-test";
    registerTrackingProvider({ name: providerName, track });
    onTestFinished(() => {
      unregisterTrackingProvider(providerName);
    });

    const signupResponse = await auth.handler(
      new Request(
        "https://design.example.test/workspace/_platform/auth/ba/sign-up/email",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://design.example.test",
          },
          body: JSON.stringify({
            email: "verify-me@example.com",
            password: "correct-horse-battery",
            name: "verify-me",
            callbackURL,
          }),
        },
      ),
    );
    expect(signupResponse.status).toBe(200);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "signup",
        userId: "verify-me@example.com",
        properties: expect.objectContaining({ email_verified: false }),
      }),
    );
    expect(
      (await pglite.query(`SELECT email, email_verified FROM "user"`)).rows,
    ).toEqual([{ email: "verify-me@example.com", email_verified: false }]);
    expect(
      (await pglite.query(`SELECT recipient, status FROM email_log`)).rows,
    ).toEqual([{ recipient: "verify-me@example.com", status: "sent" }]);

    const payload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      html: string;
    };
    const href = payload.html.match(
      /href="([^"]*email-link\/landing[^"]*)"/,
    )?.[1];
    expect(href).toBeTruthy();
    const landingURL = new URL(href!.replaceAll("&amp;", "&"));
    expect(landingURL.pathname).toBe(
      "/workspace/_platform/auth/email-link/landing",
    );
    expect(landingURL.searchParams.get("kind")).toBe("verify-email");
    expect(landingURL.searchParams.get("callbackURL")).toBe(callbackURL);
    const fields = emailAuthLinkFields(
      Object.fromEntries(landingURL.searchParams.entries()),
    );
    expect(fields).toBeTruthy();
    const landingHandler = await mountEmailAuthLandingHandler();
    for (let scannerRequest = 0; scannerRequest < 2; scannerRequest++) {
      const landing = (await landingHandler(
        createEmailAuthEvent(new Request(landingURL)),
      )) as Response;
      expect(landing.status).toBe(200);
      expect(landing.headers.get("content-type")).toContain("text/html");
      await landing.text();
    }
    expect((await pglite.query(`SELECT id FROM "session"`)).rows).toHaveLength(
      0,
    );

    const rejectedCallbackResponse = (await landingHandler(
      createEmailAuthEvent(
        createEmailAuthPostRequest(landingURL, {
          ...fields!,
          callbackURL: "https://evil.example/steal",
        }),
      ),
    )) as Response;
    const rejectedVerificationResponse = await auth.handler(
      new Request(rejectedCallbackResponse.headers.get("location")!),
    );
    expect(rejectedVerificationResponse.status).toBe(403);
    expect(track).not.toHaveBeenCalledWith(
      expect.objectContaining({ name: "email_verified" }),
    );
    expect(
      (
        await pglite.query(
          `SELECT email_verified FROM "user" WHERE email = 'verify-me@example.com'`,
        )
      ).rows,
    ).toEqual([{ email_verified: false }]);

    const continueResponse = (await landingHandler(
      createEmailAuthEvent(createEmailAuthPostRequest(landingURL, fields!)),
    )) as Response;
    expect(continueResponse.status).toBe(303);
    const verificationResponse = await auth.handler(
      new Request(continueResponse.headers.get("location")!),
    );
    expect(verificationResponse.status).toBe(302);
    expect(verificationResponse.headers.get("location")).toBe(callbackURL);
    expect(track).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "email_verified",
        userId: "verify-me@example.com",
        properties: expect.objectContaining({
          auth_user_id: expect.any(String),
          app: "design",
          email_verified: true,
        }),
      }),
    );
    const cookieHeader = verificationResponse.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
    const session = await auth.api.getSession({
      headers: new Headers({ cookie: cookieHeader }),
    });
    expect(session?.user.email).toBe("verify-me@example.com");
    expect(
      (
        await pglite.query(
          `SELECT email FROM "user" WHERE email_verified = TRUE`,
        )
      ).rows,
    ).toEqual([{ email: "verify-me@example.com" }]);
    expect((await pglite.query(`SELECT id FROM "session"`)).rows).toHaveLength(
      1,
    );
    // Log schema introspection queues one query before signup's transaction.
    expect(stats.maxWaiting).toBeLessThanOrEqual(1);
  });

  it("raises a sanitized alert when the provider rejects a sign-in email", async () => {
    vi.stubGlobal("fetch", async () =>
      Response.json({ message: "opaque provider response" }, { status: 401 }),
    );
    const { auth } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "0",
      SENDGRID_API_KEY: "example",
      EMAIL_FROM: "Test <test@example.test>",
      APP_URL: "http://localhost:3000",
    });
    const sentry = await import("./sentry.js");
    const capture = vi
      .spyOn(sentry, "captureRouteError")
      .mockReturnValue(undefined);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    onTestFinished(() => {
      capture.mockRestore();
      log.mockRestore();
    });
    await expect(
      auth.api.signInMagicLink({
        body: { email: "person@example.test", callbackURL: "/" },
        headers: new Headers({ "user-agent": "vitest" }),
      }),
    ).rejects.toMatchObject({ name: "MagicLinkDeliveryError" });
    const tags = { provider: "sendgrid", provider_status: "401" };
    expect(capture).toHaveBeenCalledExactlyOnceWith(expect.any(Error), {
      route: "magic-link",
      tags,
    });
    expect(log).toHaveBeenCalledWith("[auth] sign-in email rejected", tags);
    expect(capture.mock.calls[0]?.[0]).toMatchObject({
      message: "Sign-in email rejected by mail provider",
    });
    expect(JSON.stringify(capture.mock.calls)).not.toMatch(
      /example.test|opaque provider response|requestPayload|responseBody/,
    );
  });

  it("keeps a magic link usable after a scanner-shaped GET", async () => {
    const fetchMock = vi.fn(
      async (_input: unknown, _init?: RequestInit) =>
        new Response(JSON.stringify({ id: "email_magic" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auth, pglite } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "0",
      RESEND_API_KEY: "re_test_not_a_real_key",
      EMAIL_FROM: "Test <test@example.test>",
      APP_URL: "http://localhost:3000",
      BETTER_AUTH_TRUSTED_ORIGINS: "https://workspace.example.test",
    });
    const email = "magic-link-user@example.test";

    await auth.api.signUpEmail({
      body: {
        email,
        password: "correct-horse-battery",
        name: "magic-link-user",
      },
      headers: new Headers({ "user-agent": "vitest" }),
    });
    await auth.api.signInMagicLink({
      body: {
        email,
        callbackURL: "https://workspace.example.test/after-magic-link",
      },
      headers: new Headers({ "user-agent": "vitest" }),
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const payload = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body)) as {
      html: string;
    };
    const href = payload.html.match(
      /href="([^"]*email-link\/landing[^"]*)"/,
    )?.[1];
    expect(href).toBeTruthy();
    const landingURL = new URL(href!.replaceAll("&amp;", "&"));
    expect(landingURL.pathname).toBe(EMAIL_AUTH_LINK_LANDING_PATH);
    expect(landingURL.searchParams.get("callbackURL")).toBe(
      "https://workspace.example.test/after-magic-link",
    );

    const fields = emailAuthLinkFields(
      Object.fromEntries(landingURL.searchParams.entries()),
    );
    expect(fields).toBeTruthy();
    const landingHandler = await mountEmailAuthLandingHandler();
    const sessionsBeforeVerification = await pglite.query(
      `SELECT id FROM "session"`,
    );
    for (let scannerRequest = 0; scannerRequest < 2; scannerRequest++) {
      const landingResponse = (await landingHandler(
        createEmailAuthEvent(new Request(landingURL)),
      )) as Response;
      expect(landingResponse.status).toBe(200);
      await landingResponse.text();
    }
    expect((await pglite.query(`SELECT id FROM "session"`)).rows.length).toBe(
      sessionsBeforeVerification.rows.length,
    );

    const continueResponse = (await landingHandler(
      createEmailAuthEvent(createEmailAuthPostRequest(landingURL, fields!)),
    )) as Response;
    expect(continueResponse.status).toBe(303);
    const verificationResponse = await auth.handler(
      new Request(continueResponse.headers.get("location")!),
    );
    expect(verificationResponse.status).toBe(302);
    expect(verificationResponse.headers.get("location")).toContain(
      "https://workspace.example.test/after-magic-link",
    );
    const setCookies = verificationResponse.headers.getSetCookie();
    const cookieHeader = setCookies
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
    expect(cookieHeader).toContain("session_token=");
    const session = await auth.api.getSession({
      headers: new Headers({ cookie: cookieHeader }),
    });
    expect(session?.user.email).toBe(email);
    expect(
      (await pglite.query(`SELECT id FROM "session"`)).rows.length,
    ).toBeGreaterThan(0);
  });

  it("keeps email-change confirmations scanner-safe with custom app paths", async () => {
    const fetchMock = vi.fn(
      async (_input: unknown, _init?: RequestInit) =>
        new Response(JSON.stringify({ id: "email_change" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auth, pglite } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "0",
      NODE_ENV: "production",
      RESEND_API_KEY: "re_test_not_a_real_key",
      EMAIL_FROM: "Test <test@example.test>",
      APP_URL: "https://design.example.test",
      VITE_APP_BASE_PATH: "/workspace",
      AGENT_NATIVE_CONFIG_RUNTIME_FRAMEWORK_ROUTE_PREFIX: "/_platform",
      BETTER_AUTH_TRUSTED_ORIGINS: "https://workspace.example.test",
    });
    const email = "current-email@example.com";
    const newEmail = "new-email@example.com";
    const password = "correct-horse-battery";
    const callbackURL = "https://workspace.example.test/account";

    const { registerTrackingProvider, unregisterTrackingProvider } =
      await import("../tracking/index.js");
    const track = vi.fn();
    const providerName = "email-change-test";
    registerTrackingProvider({ name: providerName, track });
    onTestFinished(() => {
      unregisterTrackingProvider(providerName);
    });

    await auth.api.signUpEmail({
      body: { email, password, name: "email-change" },
      headers: new Headers({ "user-agent": "vitest" }),
    });
    await pglite.exec(
      `UPDATE "user" SET email_verified = TRUE WHERE email = '${email}'`,
    );

    const signInResponse = await auth.handler(
      new Request(
        "https://design.example.test/workspace/_platform/auth/ba/sign-in/email",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            origin: "https://design.example.test",
          },
          body: JSON.stringify({ email, password }),
        },
      ),
    );
    expect(signInResponse.status).toBe(200);
    const cookieHeader = signInResponse.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";")[0])
      .join("; ");
    expect(cookieHeader).toContain("session_token=");

    const changeEmailResponse = await auth.handler(
      new Request(
        "https://design.example.test/workspace/_platform/auth/ba/change-email",
        {
          method: "POST",
          headers: {
            "content-type": "application/json",
            cookie: cookieHeader,
            origin: "https://design.example.test",
          },
          body: JSON.stringify({ newEmail, callbackURL }),
        },
      ),
    );
    expect(changeEmailResponse.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const firstEmail = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body),
    ) as { to: string; html: string };
    expect(firstEmail.to).toBe(email);
    const firstHref = firstEmail.html.match(
      /href="([^"]*email-link\/landing[^"]*)"/,
    )?.[1];
    expect(firstHref).toBeTruthy();
    const firstLandingURL = new URL(firstHref!.replaceAll("&amp;", "&"));
    expect(firstLandingURL.pathname).toBe(
      "/workspace/_platform/auth/email-link/landing",
    );
    expect(firstLandingURL.searchParams.get("callbackURL")).toBe(callbackURL);

    const landingHandler = await mountEmailAuthLandingHandler();
    const firstFields = emailAuthLinkFields(
      Object.fromEntries(firstLandingURL.searchParams.entries()),
    );
    expect(firstFields).toBeTruthy();
    for (let scannerRequest = 0; scannerRequest < 2; scannerRequest++) {
      const landingResponse = (await landingHandler(
        createEmailAuthEvent(new Request(firstLandingURL)),
      )) as Response;
      expect(landingResponse.status).toBe(200);
      await landingResponse.text();
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect((await pglite.query(`SELECT email FROM "user"`)).rows).toEqual([
      { email },
    ]);

    const firstContinue = (await landingHandler(
      createEmailAuthEvent(
        createEmailAuthPostRequest(firstLandingURL, firstFields!),
      ),
    )) as Response;
    expect(firstContinue.status).toBe(303);
    const firstVerification = await auth.handler(
      new Request(firstContinue.headers.get("location")!),
    );
    expect(firstVerification.status).toBe(302);
    expect(firstVerification.headers.get("location")).toBe(callbackURL);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const secondEmail = JSON.parse(
      String(fetchMock.mock.calls[1]?.[1]?.body),
    ) as { to: string; html: string };
    expect(secondEmail.to).toBe(newEmail);
    const secondHref = secondEmail.html.match(
      /href="([^"]*email-link\/landing[^"]*)"/,
    )?.[1];
    expect(secondHref).toBeTruthy();
    const secondLandingURL = new URL(secondHref!.replaceAll("&amp;", "&"));
    expect(secondLandingURL.pathname).toBe(firstLandingURL.pathname);

    const secondFields = emailAuthLinkFields(
      Object.fromEntries(secondLandingURL.searchParams.entries()),
    );
    expect(secondFields).toBeTruthy();
    const scannerLandingResponse = (await landingHandler(
      createEmailAuthEvent(new Request(secondLandingURL)),
    )) as Response;
    expect(scannerLandingResponse.status).toBe(200);
    await scannerLandingResponse.text();
    expect((await pglite.query(`SELECT email FROM "user"`)).rows).toEqual([
      { email },
    ]);

    const secondContinue = (await landingHandler(
      createEmailAuthEvent(
        createEmailAuthPostRequest(secondLandingURL, secondFields!),
      ),
    )) as Response;
    expect(secondContinue.status).toBe(303);
    const secondVerification = await auth.handler(
      new Request(secondContinue.headers.get("location")!),
    );
    expect(secondVerification.status).toBe(302);
    expect(secondVerification.headers.get("location")).toBe(callbackURL);
    expect(
      (await pglite.query(`SELECT email, email_verified FROM "user"`)).rows,
    ).toEqual([{ email: newEmail, email_verified: true }]);
    expect(track).not.toHaveBeenCalledWith(
      expect.objectContaining({ name: "email_verified" }),
    );
  });

  it("rejects a verified user's email change when the confirmation cannot be delivered", async () => {
    const fetchMock = vi.fn(
      async (_input: unknown, _init?: RequestInit) =>
        new Response(JSON.stringify({ id: "email_ok" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auth, pglite } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "1",
      RESEND_API_KEY: "re_test_not_a_real_key",
      EMAIL_FROM: "Test <test@example.test>",
      APP_URL: "https://auth.example.test",
    });
    await auth.api.signUpEmail({
      body: {
        email: "change-me@example.test",
        password: "correct-horse-battery",
        name: "change-me",
      },
    });
    await pglite.exec('UPDATE "user" SET email_verified = TRUE');
    const signIn = await auth.api.signInEmail({
      body: {
        email: "change-me@example.test",
        password: "correct-horse-battery",
      },
      returnHeaders: true,
    });
    const cookie = signIn.headers
      .getSetCookie()
      .map((value) => value.split(";")[0])
      .join("; ");
    const headers = () => new Headers({ cookie });
    const changeEmail = () =>
      auth.api.changeEmail({
        body: { newEmail: "changed@example.test" },
        headers: headers(),
      });

    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ message: "API key is invalid" }), {
          status: 401,
        }),
    );
    await expect(changeEmail()).rejects.toThrow();
    expect((await pglite.query('SELECT email FROM "user"')).rows).toEqual([
      { email: "change-me@example.test" },
    ]);

    fetchMock.mockImplementation(
      async () =>
        new Response(JSON.stringify({ id: "email_retry" }), { status: 200 }),
    );
    await expect(changeEmail()).resolves.toEqual({ status: true });
    expect(fetchMock).toHaveBeenCalled();
  });
});

describe("where a magic link returns to", () => {
  afterEach(async () => {
    const { closeDbExec } = await import("../db/client.js");
    await closeDbExec();
    vi.doUnmock("drizzle-orm/neon-serverless");
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  const EMAIL = "viewer@example.test";
  const ORIGIN = "http://localhost:3000";
  const NEW_USER_PATH = "/_agent-native/auth/magic-link/new-user";

  async function boot(env: Record<string, string> = {}) {
    const fetchMock = vi.fn(
      async (_input: unknown, _init?: RequestInit) =>
        new Response(JSON.stringify({ id: "email_magic" }), { status: 200 }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const { auth } = await bootSignUp({
      AUTH_REQUIRE_EMAIL_VERIFICATION: "0",
      RESEND_API_KEY: "re_test_not_a_real_key",
      EMAIL_FROM: "Test <test@example.test>",
      APP_URL: ORIGIN,
      ...env,
    });
    const handlerFor = await mountAuthHandlers();

    async function requestLink(callbackURL: string): Promise<URL> {
      fetchMock.mockClear();
      await expect(
        handlerFor("/_agent-native/auth/magic-link")(
          createEmailAuthEvent(
            new Request(`${ORIGIN}/_agent-native/auth/magic-link`, {
              method: "POST",
              headers: { "content-type": "application/json", origin: ORIGIN },
              body: JSON.stringify({ email: EMAIL, callbackURL }),
            }),
          ),
        ),
      ).resolves.toEqual({ ok: true });
      const mail = fetchMock.mock.calls
        .map((call) => String(call[1]?.body ?? ""))
        .find((body) => body.includes("email-link/landing"));
      const { html } = JSON.parse(mail ?? "{}") as { html?: string };
      const href = html?.match(/href="([^"]*email-link\/landing[^"]*)"/)?.[1];
      if (!href) throw new Error("No sign-in link was emailed.");
      return new URL(href.replaceAll("&amp;", "&"));
    }

    function redirectOf(response: unknown): URL {
      const location = (response as Response).headers.get("location");
      if (!location) throw new Error("The response is not a redirect.");
      return new URL(location, ORIGIN);
    }

    // Everything the emailed link does, up to the page the person lands on.
    async function followLink(landingURL: URL): Promise<string> {
      const fields = emailAuthLinkFields(
        Object.fromEntries(landingURL.searchParams.entries()),
      );
      if (!fields) throw new Error("The emailed link has no token.");
      const confirmed = redirectOf(
        await handlerFor(EMAIL_AUTH_LINK_LANDING_PATH)(
          createEmailAuthEvent(createEmailAuthPostRequest(landingURL, fields)),
        ),
      );
      const verified = redirectOf(await auth.handler(new Request(confirmed)));
      if (!verified.pathname.endsWith(NEW_USER_PATH)) return verified.href;
      return redirectOf(
        await handlerFor(NEW_USER_PATH)(
          createEmailAuthEvent(new Request(verified)),
        ),
      ).href;
    }

    return { requestLink, followLink };
  }

  const DESIGN_LINK =
    "/design/d1?view=overview&screen=s%201&note=50%25%20off&zoom=80#node=a";

  it("keeps the whole link for a new user, then for the same person signing in again", async () => {
    const { requestLink, followLink } = await boot();

    expect(await followLink(await requestLink(DESIGN_LINK))).toBe(
      `${ORIGIN}${DESIGN_LINK}`,
    );
    expect(await followLink(await requestLink(DESIGN_LINK))).toBe(
      `${ORIGIN}${DESIGN_LINK}`,
    );
  });

  it("keeps a link carried inside the identity bootstrap return", async () => {
    const { requestLink, followLink } = await boot();
    const bootstrap = `/_agent-native/identity/bootstrap?${new URLSearchParams({
      return: DESIGN_LINK,
    })}`;

    const asNewUser = new URL(await followLink(await requestLink(bootstrap)));
    expect(asNewUser.pathname).toBe("/_agent-native/identity/bootstrap");
    expect(asNewUser.searchParams.get("return")).toBe(DESIGN_LINK);

    const asExisting = new URL(await followLink(await requestLink(bootstrap)));
    expect(asExisting.searchParams.get("return")).toBe(DESIGN_LINK);
  });

  it("keeps a link longer than a sign-in continuation can be", async () => {
    const { requestLink, followLink } = await boot();
    const link = `/design/d1?a=1&note=${"x".repeat(600)}&b=2`;

    expect(await followLink(await requestLink(link))).toBe(`${ORIGIN}${link}`);
  });

  it("keeps the link under an app's base path", async () => {
    const { requestLink, followLink } = await boot({
      VITE_APP_BASE_PATH: "/studio",
    });

    expect(await followLink(await requestLink(`/studio${DESIGN_LINK}`))).toBe(
      `${ORIGIN}/studio${DESIGN_LINK}`,
    );
  });

  it("still opens a link emailed before callbacks were escaped", async () => {
    const { requestLink, followLink } = await boot();
    const landing = await requestLink("/design/d1");
    landing.searchParams.set(
      "callbackURL",
      `${ORIGIN}/design/d1?view=overview`,
    );
    landing.searchParams.set(
      "newUserCallbackURL",
      `${ORIGIN}${NEW_USER_PATH}?return=${encodeURIComponent("/design/d1?view=overview")}`,
    );

    expect(await followLink(landing)).toBe(`${ORIGIN}/design/d1?view=overview`);
  });

  it.each([
    ["another origin", "https://evil.example/steal"],
    ["a protocol-relative URL", "//evil.example/steal"],
    ["a backslash URL", "/\\evil.example/steal"],
    ["an escaped protocol-relative URL", "%2F%2Fevil.example/steal"],
    ["a sign-in page", "/sign-in?c=abc"],
  ])("sends a new user home instead of to %s", async (_name, target) => {
    const { requestLink, followLink } = await boot();
    const landing = await requestLink("/design/d1");
    // The mailed link can be edited, so the landing route has to refuse too.
    landing.searchParams.set(
      "newUserCallbackURL",
      `${ORIGIN}${NEW_USER_PATH}?return=${encodeURIComponent(encodeURIComponent(target))}`,
    );

    expect(await followLink(landing)).toBe(`${ORIGIN}/`);
  });
});
