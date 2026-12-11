import { defineEventHandler } from "h3";
import { afterEach, describe, it, expect, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import * as org from "../org/context.js";
import * as auth from "./auth.js";
import { createServer } from "./create-server.js";
import * as credentials from "./credential-provider.js";
import { sessionResolutionFailure } from "./session-resolution-errors.js";

describe("createServer", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    resetAppConfigForTests();
  });

  // oracle-change: removed defined-only createServer option tests (cors false, jsonLimit, router shape) and the parseEnvFile block that tested a copy of the parser inside the spec; the createServer behaviour tests below remain the proof

  it("keeps safe database codes and causes in server error logs", async () => {
    const privateValue = "private customer value";
    const cause = Object.assign(new Error("duplicate key"), { code: "23505" });
    const error = Object.assign(
      new Error(
        `Failed query: INSERT INTO users (email) VALUES ($1)\n\tparams: ${privateValue}`,
      ),
      { code: "23505", cause },
    );
    const consoleError = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const { app } = createServer();
    app.use(
      "/_test/server-error",
      defineEventHandler(() => {
        throw error;
      }),
    );

    const response = await app.request("http://localhost/_test/server-error");
    const loggedParts = consoleError.mock.calls.find(
      ([message]) =>
        typeof message === "string" &&
        message.startsWith("[agent-native] Server error:"),
    )?.[1];

    expect(response.status).toBe(500);
    expect(loggedParts).toMatchObject({
      diagnostics: {
        cause: {
          type: "Error",
          diagnostics: {
            code: "23505",
            cause: {
              type: "Error",
              message: "duplicate key",
              diagnostics: { code: "23505" },
            },
          },
        },
      },
    });
    expect(JSON.stringify(loggedParts)).not.toContain(privateValue);
  });

  it("answers MCP directory preflights before authentication", async () => {
    vi.stubEnv("CORS_ALLOWED_ORIGINS", "https://chatgpt.com");
    const { app } = createServer();
    let directoryHandlerReached = false;
    app.use(
      "/mcp/directory",
      defineEventHandler(() => {
        directoryHandlerReached = true;
        return new Response(null, { status: 401 });
      }),
    );

    const response = await app.request("http://localhost/mcp/directory", {
      method: "OPTIONS",
      headers: {
        origin: "https://chatgpt.com",
        "access-control-request-method": "POST",
        "access-control-request-headers": "authorization,content-type",
      },
    });

    expect(response.status).toBe(204);
    expect(directoryHandlerReached).toBe(false);
    expect(response.headers.get("access-control-allow-origin")).toBe(
      "https://chatgpt.com",
    );
  });

  it("uses the shared app config for the liveness message", async () => {
    defineAppConfig({ app: { name: "Test app", pingMessage: "ready" } });
    const { app } = createServer();

    const res = await app.request("http://localhost/_agent-native/ping");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ message: "ready" });
  });

  it.each([
    "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
    "https://shakira-professor-conscious-frederick-trycloudflare-com.web-sandbox.oaiusercontent.com",
  ])("allows MCP app transplant preflights from %s", async (origin) => {
    const { app } = createServer();

    const res = await app.request(
      "http://localhost/_agent-native/embed/start?ticket=test-ticket",
      {
        method: "OPTIONS",
        headers: {
          origin,
          "access-control-request-method": "GET",
          "access-control-request-headers":
            "accept, x-agent-native-embed-transplant",
        },
      },
    );

    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe(origin);
    expect(res.headers.get("Access-Control-Allow-Headers")).toContain(
      "X-Agent-Native-Embed-Transplant",
    );
    expect(res.headers.get("Access-Control-Allow-Headers")).toContain(
      "X-User-Timezone",
    );
    expect(res.headers.get("Access-Control-Allow-Headers")).toContain(
      "X-User-Locale",
    );
  });

  it.each([
    "https://520ba469ac5783c72c33d79bea940871.claudemcpcontent.com",
    "https://shakira-professor-conscious-frederick-trycloudflare-com.web-sandbox.oaiusercontent.com",
  ])(
    "allows MCP app authorization preflights in production from %s",
    async (origin) => {
      const prevNodeEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      try {
        const { app } = createServer();

        const res = await app.request("http://localhost/home", {
          method: "OPTIONS",
          headers: {
            origin,
            "access-control-request-method": "GET",
            "access-control-request-headers": "authorization",
          },
        });

        expect(res.status).toBe(204);
        expect(res.headers.get("Access-Control-Allow-Origin")).toBe(origin);
        expect(res.headers.get("Access-Control-Allow-Headers")).toContain(
          "Authorization",
        );

        const embedTargetRes = await app.request("http://localhost/home", {
          method: "OPTIONS",
          headers: {
            origin,
            "access-control-request-method": "GET",
            "access-control-request-headers": "x-agent-native-embed-target",
          },
        });
        expect(embedTargetRes.status).toBe(204);
        expect(embedTargetRes.headers.get("Access-Control-Allow-Origin")).toBe(
          origin,
        );

        const rejectedRes = await app.request("http://localhost/home", {
          method: "OPTIONS",
          headers: {
            origin: "https://evil.example",
            "access-control-request-method": "GET",
            "access-control-request-headers": "authorization",
          },
        });
        expect(
          rejectedRes.headers.get("Access-Control-Allow-Origin"),
        ).toBeNull();
      } finally {
        process.env.NODE_ENV = prevNodeEnv;
      }
    },
  );

  it.each([
    { code: "57014", status: 503 },
    { code: "42501", status: 500 },
  ])(
    "does not probe Personal credentials after org failure $code",
    async ({ code, status }) => {
      const cause = Object.assign(new Error("Fake membership failure"), {
        code,
      });
      const error = sessionResolutionFailure(cause);
      vi.spyOn(auth, "getSession").mockResolvedValue({
        email: "member@example.test",
        orgId: "stale-org",
      });
      vi.spyOn(org, "getOrgContext").mockRejectedValue(error);
      const secret = vi
        .spyOn(credentials, "resolveSecret")
        .mockResolvedValue("fake-secret");
      const { app } = createServer({
        envKeys: [{ key: "OPENAI_API_KEY", label: "OpenAI" }],
      });
      const response = await app.request(
        "http://localhost/_agent-native/env-status",
      );
      expect(response.status).toBe(status);
      expect(response.headers.get("Retry-After")).toBe(
        status === 503 ? "5" : null,
      );
      expect(secret).not.toHaveBeenCalled();
      expect(await response.text()).not.toContain(cause.message);
    },
  );

  it("reports deploy-time env values as configured", async () => {
    vi.stubEnv("DATABASE_URL", "postgres://deploy.example/db");
    const { app } = createServer({
      envKeys: [{ key: "DATABASE_URL", label: "Database URL" }],
    });

    const res = await app.request("http://localhost/_agent-native/env-status");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        key: "DATABASE_URL",
        label: "Database URL",
        required: false,
        configured: true,
      },
    ]);
  });

  it("marks non-credential env keys as non-secret without flagging credentials", async () => {
    vi.stubEnv("ENABLE_BUILDER", "true");
    vi.stubEnv("DATABASE_URL", "postgres://deploy.example/db");
    const { app } = createServer({
      envKeys: [
        { key: "ENABLE_BUILDER", label: "Enable Builder.io", secret: false },
        { key: "DATABASE_URL", label: "Database URL" },
      ],
    });

    const res = await app.request("http://localhost/_agent-native/env-status");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        key: "ENABLE_BUILDER",
        label: "Enable Builder.io",
        required: false,
        configured: true,
        secret: false,
      },
      {
        key: "DATABASE_URL",
        label: "Database URL",
        required: false,
        configured: true,
      },
    ]);
  });

  it("reports a Netlify database through the effective URL status", async () => {
    vi.stubEnv("APP_NAME", "forms");
    vi.stubEnv("FORMS_DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NETLIFY_DATABASE_URL", "postgres://netlify.example/db");
    const { app } = createServer({
      envKeys: [
        { key: "DATABASE_URL", label: "Database URL" },
        { key: "NETLIFY_DATABASE_URL", label: "Netlify Database URL" },
      ],
    });

    const res = await app.request("http://localhost/_agent-native/env-status");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual([
      {
        key: "DATABASE_URL",
        label: "Database URL",
        required: false,
        configured: false,
      },
      {
        key: "NETLIFY_DATABASE_URL",
        label: "Netlify Database URL",
        required: false,
        configured: true,
      },
    ]);
  });

  it("returns redacted built-in runtime diagnostics without an env-name oracle", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://deploy.example/db");
    vi.stubEnv("BETTER_AUTH_SECRET", "a".repeat(64));
    const { app } = createServer();

    const res = await app.request(
      "http://localhost/_agent-native/ping?configuration=1&requiredEnv=NOTION_API_KEY",
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.configuration.status).toBe("ok");
    expect(body.configuration.issues).toEqual([]);
    expect(JSON.stringify(body)).not.toContain("NOTION_API_KEY");
    expect(JSON.stringify(body)).not.toContain("a".repeat(64));
  });

  it("reports a required env var the app declared at build time", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://deploy.example/db");
    vi.stubEnv("BETTER_AUTH_SECRET", "a".repeat(64));
    vi.stubEnv("AGENT_NATIVE_BUILD_REQUIRED_ENV", '["NOTION_API_KEY"]');
    vi.stubEnv("NOTION_API_KEY", "");
    const { app } = createServer();

    const missing = await app.request(
      "http://localhost/_agent-native/ping?configuration=1",
    );
    const { configuration } = await missing.json();
    expect(configuration.issues).toEqual([
      expect.objectContaining({
        code: "missing-required-env",
        envKeys: ["NOTION_API_KEY"],
      }),
    ]);

    vi.stubEnv("NOTION_API_KEY", "secret-notion-value");
    const configured = await app.request(
      "http://localhost/_agent-native/ping?configuration=1",
    );
    const body = await configured.json();
    expect(body.configuration.issues).toEqual([]);
    expect(JSON.stringify(body)).not.toContain("secret-notion-value");
  });

  it("keeps secret strength out of the public configuration probe", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("DATABASE_URL", "postgres://deploy.example/db");
    vi.stubEnv("BETTER_AUTH_SECRET", "short");
    vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
    vi.stubEnv("A2A_SECRET", "also-short");
    const { app } = createServer();

    const res = await app.request(
      "http://localhost/_agent-native/ping?configuration=1",
    );

    const { configuration } = await res.json();
    expect(configuration.issues).toEqual([]);
    expect(JSON.stringify(configuration)).not.toContain("too short");
  });

  describe("missing-settings line of the configuration probe", () => {
    // Cleared explicitly so ambient deploy markers and secrets in the shell or
    // a leaked stub cannot decide the answer.
    function stubUnconfiguredDeploy() {
      for (const key of [
        "APP_NAME",
        "DATABASE_URL",
        "DATABASE_URL_UNPOOLED",
        "NETLIFY_DATABASE_URL",
        "NETLIFY_DATABASE_URL_UNPOOLED",
        "NETLIFY_FUNCTION_NAME",
        "NETLIFY_LOCAL",
        "AWS_LAMBDA_FUNCTION_NAME",
        "LAMBDA_TASK_ROOT",
        "AWS_EXECUTION_ENV",
        "VERCEL_FUNCTION_ID",
        "VERCEL_REGION",
        "VERCEL_ENV",
        "CONTEXT",
        "NETLIFY_CONTEXT",
        "BRANCH",
        "SENTRY_ENVIRONMENT",
        "AGENT_NATIVE_DEPLOYMENT_ENVIRONMENT",
        "AGENT_NATIVE_BUILD_PRODUCTION_SERVER",
        "BETTER_AUTH_SECRET",
        "A2A_SECRET",
      ]) {
        vi.stubEnv(key, "");
      }
    }

    function codesOf(configuration: { issues: Array<{ code: string }> }) {
      return configuration.issues.map((issue) => issue.code);
    }

    it("reports the database and auth secret a Netlify function refuses, without NODE_ENV", async () => {
      stubUnconfiguredDeploy();
      vi.stubEnv("NODE_ENV", "");
      vi.stubEnv("NETLIFY_FUNCTION_NAME", "server");
      const { app } = createServer();

      const res = await app.request(
        "http://localhost/_agent-native/ping?configuration=1",
      );

      expect(res.status).toBe(200);
      const { configuration } = await res.json();
      expect(configuration.status).toBe("error");
      expect(codesOf(configuration)).toEqual(
        expect.arrayContaining(["missing-database-url", "missing-auth-secret"]),
      );
      expect(JSON.stringify(configuration)).not.toContain("pglite:");
    });

    it("reports only the auth secret once the database is hosted Postgres", async () => {
      stubUnconfiguredDeploy();
      vi.stubEnv("NODE_ENV", "");
      vi.stubEnv("NETLIFY_FUNCTION_NAME", "server");
      vi.stubEnv("DATABASE_URL", "postgres://user:pass@db.example.test/app");
      const { app } = createServer();

      const res = await app.request(
        "http://localhost/_agent-native/ping?configuration=1",
      );

      const { configuration } = await res.json();
      expect(codesOf(configuration)).toEqual(["missing-auth-secret"]);
    });

    it("reports no missing setting for local PGlite under pnpm dev", async () => {
      stubUnconfiguredDeploy();
      vi.stubEnv("NODE_ENV", "development");
      const { app } = createServer();

      const res = await app.request(
        "http://localhost/_agent-native/ping?configuration=1",
      );

      const { configuration } = await res.json();
      for (const code of [
        "missing-database-url",
        "local-database-in-production",
        "missing-auth-secret",
        "missing-a2a-secret",
      ]) {
        expect(codesOf(configuration)).not.toContain(code);
      }
    });

    it("asks a new local app to fix nothing", async () => {
      // The setup prompt has the agent read this probe; an "ok" answer must
      // not come with instructions to change the deployment.
      stubUnconfiguredDeploy();
      vi.stubEnv("NODE_ENV", "development");
      const { app } = createServer();

      const res = await app.request(
        "http://localhost/_agent-native/ping?configuration=1",
      );

      const { configuration } = await res.json();
      expect(configuration).toMatchObject({ status: "ok", prompt: "" });
    });
  });

  it("honors app opt-outs in the public configuration probe", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const { app } = createServer();

    const res = await app.request(
      "http://localhost/_agent-native/ping?configuration=1&auth=0&database=0",
    );

    expect(res.status).toBe(200);
    expect((await res.json()).configuration).toMatchObject({
      ok: true,
      status: "ok",
      issues: [],
    });
  });

  it("rejects env-var writes outside the configured key list", async () => {
    const { app } = createServer({
      envKeys: [{ key: "GOOGLE_CLIENT_ID", label: "Google client ID" }],
    });

    const res = await app.request("http://localhost/_agent-native/env-vars", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        vars: [{ key: "GOOGLE_CLIENT_SECRET", value: "secret" }],
      }),
    });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({
      error: "Unsupported env key: GOOGLE_CLIENT_SECRET",
    });
  });
});
