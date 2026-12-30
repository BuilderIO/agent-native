import { describe, expect, it } from "vitest";

import {
  buildRuntimeConfigPrompt,
  databaseEnvKeys,
  formatRuntimeConfigReport,
  getRuntimeConfigReport,
  isTruthyRuntimeValue,
  parseRuntimeConfigReport,
  runtimeConfigRequirementsFromSearchParams,
} from "./runtime-config.js";

describe("runtime configuration diagnostics", () => {
  it("parses typed runtime flag spellings consistently", () => {
    expect(isTruthyRuntimeValue("true")).toBe(true);
    expect(isTruthyRuntimeValue("on")).toBe(true);
    expect(isTruthyRuntimeValue(false)).toBe(false);
    expect(isTruthyRuntimeValue("off")).toBe(false);
  });

  it("accepts the framework defaults when production deploy values exist", () => {
    const report = getRuntimeConfigReport(
      {
        NODE_ENV: "production",
        DATABASE_URL: "postgres://db.example/app",
        BETTER_AUTH_SECRET: "a".repeat(64),
      },
      {},
      { phase: "runtime" },
    );

    expect(report).toMatchObject({
      ok: true,
      status: "ok",
      environment: "production",
      issues: [],
    });
  });

  it("gives a healthy report no prompt to fix anything", () => {
    // An agent that reads the probe after setup must not be told to fix a
    // deployment that has nothing wrong with it.
    const report = getRuntimeConfigReport(
      { NODE_ENV: "development" },
      {},
      { phase: "runtime", appName: "Chat" },
    );

    expect(report.status).toBe("ok");
    expect(report.prompt).toBe("");
    expect(formatRuntimeConfigReport(report)).toBe(
      "[agent-native] development runtime configuration is ready.",
    );
  });

  it("reports the auth and database fixes without exposing values", () => {
    const report = getRuntimeConfigReport(
      {
        NODE_ENV: "production",
        AUTH_DISABLED: "true",
        DATABASE_URL: "pglite:./data/pglite",
      },
      {},
      { phase: "runtime", appName: "chat" },
    );

    expect(report.status).toBe("error");
    expect(report.issues.map((issue) => issue.code)).toEqual([
      "auth-disabled-in-production",
      "missing-auth-secret",
      "local-database-in-production",
    ]);
    expect(report.prompt).toContain("BETTER_AUTH_SECRET");
    expect(report.prompt).not.toContain("pglite:./data/pglite");
    expect(formatRuntimeConfigReport(report)).toContain(
      "Copy the prompt below to an AI coding agent",
    );
  });

  it("flags production secrets that cannot meet the documented strength", () => {
    const report = getRuntimeConfigReport(
      {
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "short",
        AGENT_NATIVE_WORKSPACE: "1",
        A2A_SECRET: "also-short",
        DATABASE_URL: "postgres://db.example/app",
      },
      {},
      { phase: "runtime" },
    );

    expect(report.issues.map((issue) => issue.code)).toEqual([
      "weak-auth-secret",
      "weak-a2a-secret",
    ]);
    expect(report.prompt).toContain("openssl rand -hex 32");
  });

  it("leaves secret strength out when the caller opts out", () => {
    const report = getRuntimeConfigReport(
      {
        NODE_ENV: "production",
        BETTER_AUTH_SECRET: "short",
        AGENT_NATIVE_WORKSPACE: "1",
        A2A_SECRET: "also-short",
        DATABASE_URL: "postgres://db.example/app",
      },
      { requiredEnv: ["NOTION_API_KEY"] },
      { phase: "runtime", includeSecretStrength: false },
    );

    expect(report.issues.map((issue) => issue.code)).toEqual([
      "missing-required-env",
    ]);
    expect(report.prompt).not.toContain("too short");
  });

  it("uses the workspace A2A secret as the auth fallback", () => {
    const report = getRuntimeConfigReport(
      {
        NODE_ENV: "production",
        AGENT_NATIVE_WORKSPACE: "1",
        A2A_SECRET: "a".repeat(32),
        DATABASE_URL: "postgres://db.example/app",
      },
      {},
      { phase: "build" },
    );

    expect(report).toMatchObject({ ok: true, status: "ok" });
  });

  it("requires the workspace A2A secret even when app auth is disabled", () => {
    const report = getRuntimeConfigReport(
      {
        NODE_ENV: "production",
        AGENT_NATIVE_WORKSPACE: "1",
        DATABASE_URL: "postgres://db.example/app",
      },
      { authEnabled: false },
      { phase: "runtime" },
    );

    expect(report.issues.map((issue) => issue.code)).toEqual([
      "missing-a2a-secret",
    ]);
  });

  it("reports disabled sign-in on every build, but only checked apps at runtime", () => {
    const codes = (phase: "build" | "runtime", authEnabled: boolean) =>
      getRuntimeConfigReport(
        { NODE_ENV: "production", AUTH_DISABLED: "true" },
        { authEnabled, databaseRequired: false },
        { phase },
      ).issues.map((issue) => issue.code);
    expect(codes("build", false)).toEqual(["auth-disabled-in-production"]);
    expect(codes("build", true)).toContain("auth-disabled-in-production");
    expect(codes("runtime", true)).toContain("auth-disabled-in-production");
    expect(codes("runtime", false)).toEqual([]);
  });

  it("checks the first database address the server can use", () => {
    const issues = (env: Record<string, string>) =>
      getRuntimeConfigReport(
        { NODE_ENV: "production", ...env },
        { authEnabled: false },
        { appName: "my-app" },
      ).issues.map((issue) => [issue.code, issue.envKeys]);
    const hosted = "postgres://db.example/app";
    const invalid = "https://example.invalid";
    const local = "local-database-in-production";
    expect(
      issues({ MY_APP_DATABASE_URL: invalid, DATABASE_URL: hosted }),
    ).toEqual([]);
    expect(
      issues({ DATABASE_URL: "pglite:db", NETLIFY_DATABASE_URL: hosted }),
    ).toEqual([[local, ["DATABASE_URL"]]]);
    expect(issues({ MY_APP_DATABASE_URL: " ", DATABASE_URL: invalid })).toEqual(
      [[local, ["DATABASE_URL"]]],
    );
    expect(issues({})).toEqual([
      [
        "missing-database-url",
        ["MY_APP_DATABASE_URL", "DATABASE_URL", "NETLIFY_DATABASE_URL"],
      ],
    ]);
  });

  it.each([" my-app ", "3d-app", "My App"])(
    "reads the database for the app name %j the way the server does",
    (appName) => {
      const [key] = databaseEnvKeys({}, appName);
      const report = getRuntimeConfigReport(
        { NODE_ENV: "production", [key]: "pglite:db", DATABASE_URL: "x" },
        { authEnabled: false },
        { appName },
      );
      expect(report.issues.map((issue) => issue.envKeys)).toEqual([[key]]);
    },
  );

  it("names only variables a host can store", () => {
    const report = getRuntimeConfigReport(
      { NODE_ENV: "production" },
      { authEnabled: false },
      { appName: "My App" },
    );
    expect(report.issues[0]?.envKeys).toEqual([
      "DATABASE_URL",
      "NETLIFY_DATABASE_URL",
    ]);
    expect(report.issues[0]?.message).not.toContain("MY APP");
  });

  it("checks the database independently when an app opts out of auth", () => {
    const report = getRuntimeConfigReport(
      { NODE_ENV: "production" },
      { authEnabled: false, databaseRequired: true },
      { phase: "runtime" },
    );

    expect(report.issues.map((issue) => issue.code)).toEqual([
      "missing-database-url",
    ]);
  });

  it("keeps custom requirements configurable and validates server responses", () => {
    const report = getRuntimeConfigReport(
      { NODE_ENV: "development" },
      {
        authEnabled: false,
        databaseRequired: false,
        requiredEnv: ["NOTION_API_KEY"],
      },
      { phase: "runtime" },
    );

    expect(report.issues).toMatchObject([
      {
        code: "missing-required-env",
        severity: "warning",
        envKeys: ["NOTION_API_KEY"],
      },
    ]);
    expect(parseRuntimeConfigReport(report)).toEqual(report);
    expect(
      parseRuntimeConfigReport({ ...report, issues: "invalid" }),
    ).toBeNull();
    expect(
      parseRuntimeConfigReport({ ...report, ok: true, status: "ok" }),
    ).toBeNull();
    expect(buildRuntimeConfigPrompt(report)).toContain(
      "Do not print secret values",
    );
  });

  it("normalizes redacted probe query requirements", () => {
    expect(
      runtimeConfigRequirementsFromSearchParams(
        new URLSearchParams(
          "auth=0&database=0&requiredEnv=NOTION_API_KEY,bad key,GOOGLE_CLIENT_ID",
        ),
      ),
    ).toEqual({
      authEnabled: false,
      databaseRequired: false,
      requiredEnv: ["NOTION_API_KEY", "GOOGLE_CLIENT_ID"],
    });
  });

  describe("with the running server's missing-settings answer", () => {
    const none = {
      databaseSource: null,
      authSecretKey: null,
      a2aSecretMissing: false,
    } as const;

    it("reports a refused missing database as an error even when NODE_ENV is unset", () => {
      // A Netlify function never sets NODE_ENV, so the environment reads as
      // development while the server still refuses sign-up.
      const report = getRuntimeConfigReport(
        {},
        {},
        {
          phase: "runtime",
          appName: "chat",
          missingDeploySettings: { ...none, databaseSource: "default" },
        },
      );

      expect(report.environment).toBe("development");
      expect(report.status).toBe("error");
      expect(report.issues).toEqual([
        expect.objectContaining({
          code: "missing-database-url",
          severity: "error",
          envKeys: [
            "CHAT_DATABASE_URL",
            "DATABASE_URL",
            "NETLIFY_DATABASE_URL",
          ],
        }),
      ]);
    });

    it("names the variable that resolved to local PGlite", () => {
      const report = getRuntimeConfigReport(
        { NODE_ENV: "production", BETTER_AUTH_SECRET: "a".repeat(64) },
        {},
        {
          phase: "runtime",
          missingDeploySettings: { ...none, databaseSource: "DATABASE_URL" },
        },
      );

      expect(report.issues).toEqual([
        expect.objectContaining({
          code: "local-database-in-production",
          severity: "error",
          envKeys: ["DATABASE_URL"],
        }),
      ]);
    });

    it("reports a refused auth secret as an error even when NODE_ENV is unset", () => {
      const report = getRuntimeConfigReport(
        {},
        {},
        {
          phase: "runtime",
          missingDeploySettings: {
            ...none,
            authSecretKey: "BETTER_AUTH_SECRET",
          },
        },
      );

      expect(report.issues).toEqual([
        expect.objectContaining({
          code: "missing-auth-secret",
          severity: "error",
          envKeys: ["BETTER_AUTH_SECRET"],
        }),
      ]);
    });

    it("asks a workspace for A2A_SECRET once, since it also derives the auth secret", () => {
      const report = getRuntimeConfigReport(
        {},
        {},
        {
          phase: "runtime",
          missingDeploySettings: {
            ...none,
            authSecretKey: "A2A_SECRET",
            a2aSecretMissing: true,
          },
        },
      );

      expect(report.issues.map((issue) => issue.code)).toEqual([
        "missing-a2a-secret",
      ]);
      expect(report.issues[0]).toMatchObject({
        severity: "error",
        envKeys: ["A2A_SECRET"],
      });
    });

    it("trusts the server over the env-name checks when nothing is missing", () => {
      // Only an app-prefixed URL is set and no BETTER_AUTH_SECRET: the
      // env-name checks would flag both, but the server resolves the database
      // and a workspace-derived auth secret.
      const report = getRuntimeConfigReport(
        {
          NODE_ENV: "production",
          CHAT_DATABASE_URL: "postgres://db.example/app",
        },
        {},
        { phase: "runtime", missingDeploySettings: none },
      );

      expect(report).toMatchObject({ ok: true, issues: [] });
    });

    it("skips answers for requirements the app opts out of", () => {
      const report = getRuntimeConfigReport(
        {},
        { databaseRequired: false, authEnabled: false },
        {
          phase: "runtime",
          missingDeploySettings: {
            databaseSource: "default",
            authSecretKey: "BETTER_AUTH_SECRET",
            a2aSecretMissing: false,
          },
        },
      );

      expect(report.issues).toEqual([]);
    });
  });
});
