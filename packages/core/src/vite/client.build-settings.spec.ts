import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { build, resolveConfig } from "vite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { _ensureGuardedScaffold } from "../cli/create.js";
import { getRuntimeDatabaseSource } from "../db/client.js";
import { agentNative } from "./client.js";

const docs = "https://www.agent-native.com/docs/deployment";
const optOut =
  "If your host supplies settings at startup, set diagnostics.failOnBuild to false in agent-native.json.";
const database = "postgres://db.example/app";
const signingSecret = "example-only".repeat(4);
const originalDirectory = process.cwd();

async function buildApp() {
  await build({
    configFile: false,
    mode: "production",
    logLevel: "silent",
    plugins: agentNative().filter(
      (plugin) => plugin.name === "agent-native-config",
    ),
    build: { write: false },
  });
}

describe("production build settings", () => {
  let directory: string;

  beforeEach(() => {
    directory = fs.mkdtempSync(path.join(os.tmpdir(), "an-build-settings-"));
    process.chdir(directory);
    fs.writeFileSync("index.html", "<main>App</main>");
    fs.writeFileSync("package.json", "{}");
    _ensureGuardedScaffold(directory);
    for (const key of [
      "NETLIFY",
      "NETLIFY_LOCAL",
      "NETLIFY_CONTEXT",
      "BUILD_ID",
      "VERCEL",
      "VERCEL_ENV",
      "VERCEL_DEPLOYMENT_ID",
      "RENDER",
      "RENDER_SERVICE_ID",
      "KOYEB_APP_ID",
      "KOYEB_SERVICE_ID",
      "CF_PAGES",
      "CF_PAGES_URL",
      "DATABASE_URL",
      "NETLIFY_DATABASE_URL",
      "BETTER_AUTH_SECRET",
      "A2A_SECRET",
      "AUTH_DISABLED",
      "APP_URL",
      "BETTER_AUTH_URL",
      "APP_NAME",
      "AGENT_NATIVE_WORKSPACE",
      "VITE_AGENT_NATIVE_WORKSPACE",
      "AGENT_NATIVE_WORKSPACE_APP_ID",
      "VITE_AGENT_NATIVE_WORKSPACE_APP_ID",
      "AGENT_NATIVE_WORKSPACE_APPS_JSON",
      "VITE_AGENT_NATIVE_WORKSPACE_APPS_JSON",
      "AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD",
      "APP_TEST_REGION",
      "MY_APP_DATABASE_URL",
      "3D_APP_DATABASE_URL",
      "NOTES_DATABASE_URL",
    ])
      vi.stubEnv(key, undefined);
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    process.chdir(originalDirectory);
    fs.rmSync(directory, { recursive: true, force: true });
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    resetAppConfigForTests();
  });

  it.each([
    ["Netlify", { NETLIFY: "true", BUILD_ID: "build" }],
    ["Vercel", { VERCEL: "1", VERCEL_DEPLOYMENT_ID: "deployment" }],
    ["Render", { RENDER: "true" }],
    ["Koyeb", { KOYEB_APP_ID: "app", KOYEB_SERVICE_ID: "service" }],
  ])(
    "fails every build on %s when a new app lacks required settings",
    async (_host, env) => {
      for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
      const message = `[agent-native] Production build failed. Set BETTER_AUTH_SECRET, DATABASE_URL before deployment. ${optOut} ${docs}`;
      await expect(buildApp()).rejects.toThrow(new Error(message));
      await expect(buildApp()).rejects.toThrow(new Error(message));
      expect(console.warn).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["a second local Netlify deploy", { NITRO_PRESET: "netlify" }],
    ["GitHub Actions", { CI: "true", GITHUB_ACTIONS: "true", NETLIFY: "true" }],
    ["Docker", { NODE_ENV: "production", NITRO_PRESET: "node" }],
    ["Cloudflare", { CF_PAGES: "1", WORKERS_CI: "1" }],
    ["Amplify", { AWS_APP_ID: "app", AWS_JOB_ID: "job" }],
    [
      "the Netlify CLI",
      { NETLIFY: "true", NETLIFY_LOCAL: "true", BUILD_ID: "local" },
    ],
    ["a local Vercel build", { VERCEL: "1", VERCEL_ENV: "production" }],
    ["the Render CLI", { RENDER_SERVICE_ID: "service" }],
    ["a Koyeb app ID alone", { KOYEB_APP_ID: "app" }],
  ])("warns once without host settings on %s", async (_host, env) => {
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    await buildApp();
    await buildApp();
    expect(console.warn).toHaveBeenCalledExactlyOnceWith(
      `[agent-native] Warning. Set BETTER_AUTH_SECRET, DATABASE_URL before deployment. ${docs}`,
    );
  });

  it.each([
    [
      "BETTER_AUTH_SECRET",
      "fictional-example",
      "BETTER_AUTH_SECRET is too short.",
    ],
    [
      "AUTH_DISABLED",
      "true",
      "Authentication is disabled in production. Remove AUTH_DISABLED.",
    ],
    ["APP_URL", "invalid-example", "APP_URL is not a valid auth URL."],
    ["DATABASE_URL", "", `Set DATABASE_URL before deployment. ${optOut}`],
  ])(
    "keeps explicit true strict locally for %s",
    async (key, value, explanation) => {
      fs.writeFileSync(
        "agent-native.json",
        JSON.stringify({ diagnostics: { failOnBuild: true } }),
      );
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("DATABASE_URL", database);
      vi.stubEnv(key, value);
      await expect(buildApp()).rejects.toThrow(
        new Error(
          `[agent-native] Production build failed. ${explanation} ${docs}`,
        ),
      );
      expect(console.warn).not.toHaveBeenCalled();
    },
  );

  it("warns once when the build also resolves a server config", async () => {
    await buildApp();
    await resolveConfig(
      {
        configFile: false,
        logLevel: "silent",
        plugins: agentNative().filter(
          (plugin) => plugin.name === "agent-native-config",
        ),
      },
      "serve",
      "production",
    );
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it("lets the environment switch an existing app between all three policies", async () => {
    fs.writeFileSync(
      "agent-native.json",
      JSON.stringify({ diagnostics: { failOnBuild: false } }),
    );
    const key = "AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD";
    vi.stubEnv(key, "hosted");
    await buildApp();
    expect(console.warn).toHaveBeenCalledOnce();
    vi.stubEnv("RENDER", "true");
    await expect(buildApp()).rejects.toThrow(
      "Set BETTER_AUTH_SECRET, DATABASE_URL",
    );
    vi.stubEnv("RENDER", undefined);
    vi.stubEnv(key, "true");
    await expect(buildApp()).rejects.toThrow(
      "Set BETTER_AUTH_SECRET, DATABASE_URL",
    );
    vi.stubEnv(key, "false");
    await buildApp();
    expect(console.warn).toHaveBeenCalledOnce();
  });

  describe("on a host that supplies build settings", () => {
    beforeEach(() => {
      vi.stubEnv("RENDER", "true");
    });

    it("warns once across build passes after upgrading an existing app", async () => {
      fs.writeFileSync(
        "agent-native.json",
        JSON.stringify({ doctor: { failOnBuild: true } }),
      );
      await buildApp();
      await buildApp();
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[agent-native] Warning. Set BETTER_AUTH_SECRET, DATABASE_URL before deployment. ${docs}`,
      );
    });

    it("lets hosts provide settings at runtime, even before a strict retry", async () => {
      vi.stubEnv("AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD", "false");
      vi.stubEnv("DATABASE_URL", database);
      await buildApp();
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[agent-native] Warning. Set BETTER_AUTH_SECRET before deployment. ${docs}`,
      );
      vi.stubEnv("AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD", undefined);
      await expect(buildApp()).rejects.toThrow(
        `Set BETTER_AUTH_SECRET before deployment. ${optOut}`,
      );
    });

    it("accepts the manifest opt-out named in the error", async () => {
      fs.writeFileSync(
        "agent-native.json",
        JSON.stringify({ diagnostics: { failOnBuild: false } }),
      );
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      await buildApp();
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[agent-native] Warning. Set DATABASE_URL before deployment. ${docs}`,
      );
    });

    it("warns when a workspace can sign in but lacks its cross-app secret", async () => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("DATABASE_URL", database);
      await buildApp();
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[agent-native] Warning. The workspace runtime needs A2A_SECRET. ${docs}`,
      );
    });

    it("requires only the workspace secret when it also signs sessions", async () => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE", "1");
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "my-app");
      vi.stubEnv("MY_APP_DATABASE_URL", database);
      await expect(buildApp()).rejects.toThrow(
        new Error(
          `[agent-native] Production build failed. Set A2A_SECRET before deployment. ${optOut} ${docs}`,
        ),
      );
      vi.stubEnv("A2A_SECRET", signingSecret);
      await buildApp();
      expect(console.warn).not.toHaveBeenCalled();
    });

    it("respects app-declared requirements and disabled checks", async () => {
      fs.writeFileSync(
        "agent-native.json",
        JSON.stringify({
          runtime: {
            auth: { enabled: false },
            database: { required: false },
            environment: { required: ["APP_TEST_REGION"] },
          },
        }),
      );
      _ensureGuardedScaffold(directory);
      await expect(buildApp()).rejects.toThrow(
        new Error(
          `[agent-native] Production build failed. Set APP_TEST_REGION before deployment. ${optOut} ${docs}`,
        ),
      );
      vi.stubEnv("APP_TEST_REGION", "example");
      await buildApp();
      expect(console.warn).not.toHaveBeenCalled();
    });

    it("fails a hosted build with sign-in disabled, while a local build warns", async () => {
      vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE", "true");
      vi.stubEnv("VITE_AGENT_NATIVE_WORKSPACE_APP_ID", "my-app");
      vi.stubEnv("MY_APP_DATABASE_URL", database);
      vi.stubEnv("AUTH_DISABLED", "true");
      vi.stubEnv("A2A_SECRET", "fictional-example");
      const explanation =
        "Authentication is disabled in production. Remove AUTH_DISABLED. A2A_SECRET is too short.";
      await expect(buildApp()).rejects.toThrow(
        new Error(
          `[agent-native] Production build failed. ${explanation} ${docs}`,
        ),
      );
      expect(console.warn).not.toHaveBeenCalled();
      vi.stubEnv("RENDER", undefined);
      await buildApp();
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[agent-native] Warning. ${explanation} ${docs}`,
      );
    });

    it("fails with sign-in disabled even when the app turns the sign-in check off", async () => {
      fs.writeFileSync(
        "agent-native.json",
        JSON.stringify({ runtime: { auth: { enabled: false } } }),
      );
      _ensureGuardedScaffold(directory);
      vi.stubEnv("DATABASE_URL", database);
      await buildApp();
      expect(console.warn).not.toHaveBeenCalled();
      vi.stubEnv("AUTH_DISABLED", "true");
      await expect(buildApp()).rejects.toThrow(
        "Authentication is disabled in production. Remove AUTH_DISABLED.",
      );
    });

    it.each([
      "https://example.invalid",
      "mysql://db.example/app",
      "postgres://",
      "db.example/app",
      "file:example-path",
    ])("rejects %s, which the server can't open", async (value) => {
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("DATABASE_URL", value);
      expect(getRuntimeDatabaseSource()).toBe("default");
      await expect(buildApp()).rejects.toThrow(
        "Point DATABASE_URL to a hosted PostgreSQL database.",
      );
    });

    it("uses the same database as the server when the app's own address is invalid", async () => {
      vi.stubEnv("APP_NAME", "my-app");
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("DATABASE_URL", database);
      for (const invalid of ["https://example.invalid", "file:example-path"]) {
        vi.stubEnv("MY_APP_DATABASE_URL", invalid);
        expect(getRuntimeDatabaseSource()).toBe("DATABASE_URL");
        await buildApp();
        expect(console.warn).not.toHaveBeenCalled();
      }
      vi.stubEnv("DATABASE_URL", "pglite:example-path");
      vi.stubEnv("NETLIFY_DATABASE_URL", database);
      await expect(buildApp()).rejects.toThrow(
        "Point DATABASE_URL to a hosted PostgreSQL database.",
      );
    });

    it("rejects a local app database even when a shared hosted database is set", async () => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "my-app");
      vi.stubEnv("MY_APP_DATABASE_URL", "pglite:example-path");
      vi.stubEnv("DATABASE_URL", database);
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      await expect(buildApp()).rejects.toThrow(
        new Error(
          `[agent-native] Production build failed. Point MY_APP_DATABASE_URL to a hosted PostgreSQL database. ${optOut} ${docs}`,
        ),
      );
      vi.stubEnv("AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD", "false");
      await buildApp();
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[agent-native] Warning. Point MY_APP_DATABASE_URL to a hosted PostgreSQL database. ${docs}`,
      );
    });

    it.each([
      ["spaces around the name", { APP_NAME: " my-app " }, "MY_APP"],
      ["a name that starts with a digit", { APP_NAME: "3d-app" }, "3D_APP"],
      [
        "a blank workspace ID before the real one",
        {
          AGENT_NATIVE_WORKSPACE_APP_ID: "  ",
          VITE_AGENT_NATIVE_WORKSPACE_APP_ID: "my-app",
          APP_NAME: "notes",
        },
        "MY_APP",
      ],
    ])("finds the server's database with %s", async (_case, env, prefix) => {
      for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
      const key = prefix + "_DATABASE_URL";
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("DATABASE_URL", database);
      vi.stubEnv(key, "pglite:example-path");
      expect(getRuntimeDatabaseSource()).toBe(key);
      vi.stubEnv("AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD", "true");
      await expect(buildApp()).rejects.toThrow(
        `Point ${key} to a hosted PostgreSQL database.`,
      );
      vi.stubEnv(key, database);
      expect(getRuntimeDatabaseSource()).toBe(key);
      await buildApp();
      expect(console.warn).not.toHaveBeenCalled();
    });

    it("warns when a name in server code would skip the APP_NAME database", async () => {
      const uncertain = "if defineAppConfig() gives the app another name.";
      vi.stubEnv("APP_NAME", "mail");
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("MAIL_DATABASE_URL", database);
      vi.stubEnv("DATABASE_URL", "pglite:example-path");
      await buildApp();
      expect(console.warn).toHaveBeenLastCalledWith(
        `[agent-native] Warning. The server uses DATABASE_URL ${uncertain} ${docs}`,
      );
      for (const unusable of ["file:example-path", undefined]) {
        vi.stubEnv("DATABASE_URL", unusable);
        await buildApp();
        expect(console.warn).toHaveBeenLastCalledWith(
          `[agent-native] Warning. The server needs DATABASE_URL ${uncertain} ${docs}`,
        );
      }
      expect(getRuntimeDatabaseSource()).toBe("MAIL_DATABASE_URL");
      defineAppConfig({ app: { name: "My Mail" } });
      expect(getRuntimeDatabaseSource()).toBe("default");

      vi.stubEnv("MAIL_DATABASE_URL", "pglite:example-path");
      vi.stubEnv("DATABASE_URL", database);
      expect(getRuntimeDatabaseSource()).toBe("DATABASE_URL");
      await buildApp();
      expect(console.warn).toHaveBeenLastCalledWith(
        `[agent-native] Warning. Point MAIL_DATABASE_URL to a hosted PostgreSQL database. The server uses DATABASE_URL ${uncertain} ${docs}`,
      );
      vi.stubEnv("DATABASE_URL", undefined);
      await expect(buildApp()).rejects.toThrow(
        "Point MAIL_DATABASE_URL to a hosted PostgreSQL database.",
      );
    });

    it.each(["notes_DATABASE_URL", "MY-NOTES_DATABASE_URL", "_DATABASE_URL"])(
      "ignores %s, which no app name selects",
      async (key) => {
        vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
        vi.stubEnv(key, database);
        await expect(buildApp()).rejects.toThrow("Set DATABASE_URL");
        vi.stubEnv(key, "pglite:example-path");
        vi.stubEnv("DATABASE_URL", database);
        await buildApp();
        expect(console.warn).not.toHaveBeenCalled();
      },
    );

    it("warns about a local Netlify database without excusing a local DATABASE_URL", async () => {
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("DATABASE_URL", database);
      vi.stubEnv("NETLIFY_DATABASE_URL", "pglite:example-path");
      await buildApp();
      expect(console.warn).toHaveBeenLastCalledWith(
        `[agent-native] Warning. The server uses NETLIFY_DATABASE_URL if the app is named NETLIFY in defineAppConfig(). ${docs}`,
      );
      defineAppConfig({ app: { name: "Netlify" } });
      expect(getRuntimeDatabaseSource()).toBe("NETLIFY_DATABASE_URL");
      vi.stubEnv("DATABASE_URL", "pglite:example-path");
      vi.stubEnv("NETLIFY_DATABASE_URL", database);
      await expect(buildApp()).rejects.toThrow(
        "Point DATABASE_URL to a hosted PostgreSQL database.",
      );
    });

    it("ignores the app's name when a workspace ID selects the database", async () => {
      vi.stubEnv("AGENT_NATIVE_WORKSPACE_APP_ID", "mail");
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("MAIL_DATABASE_URL", database);
      vi.stubEnv("NOTES_DATABASE_URL", "pglite:example-path");
      defineAppConfig({ app: { name: "Notes" } });
      expect(getRuntimeDatabaseSource()).toBe("MAIL_DATABASE_URL");
      await buildApp();
      expect(console.warn).not.toHaveBeenCalled();
      vi.stubEnv("MAIL_DATABASE_URL", "pglite:example-path");
      vi.stubEnv("NOTES_DATABASE_URL", database);
      await expect(buildApp()).rejects.toThrow(
        "Point MAIL_DATABASE_URL to a hosted PostgreSQL database.",
      );
    });

    it("warns when only the server knows the app's name", async () => {
      const uncertain =
        "The server uses NOTES_DATABASE_URL if the app is named NOTES in defineAppConfig().";
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("NOTES_DATABASE_URL", database);
      await buildApp();
      expect(console.warn).toHaveBeenLastCalledWith(
        `[agent-native] Warning. Set DATABASE_URL before deployment. ${uncertain} ${docs}`,
      );
      vi.stubEnv("NOTES_DATABASE_URL", "pglite:example-path");
      await expect(buildApp()).rejects.toThrow("Set DATABASE_URL");
      vi.stubEnv("DATABASE_URL", database);
      await buildApp();
      expect(console.warn).toHaveBeenLastCalledWith(
        `[agent-native] Warning. ${uncertain} ${docs}`,
      );
      expect(getRuntimeDatabaseSource()).toBe("DATABASE_URL");
      defineAppConfig({ app: { name: "Notes" } });
      expect(getRuntimeDatabaseSource()).toBe("NOTES_DATABASE_URL");
      vi.stubEnv("NOTES_DATABASE_URL", database);
      vi.mocked(console.warn).mockClear();
      await buildApp();
      expect(console.warn).not.toHaveBeenCalled();
    });

    it("still fails for other missing settings when the database is uncertain", async () => {
      vi.stubEnv("NOTES_DATABASE_URL", database);
      await expect(buildApp()).rejects.toThrow(
        "Set BETTER_AUTH_SECRET, DATABASE_URL before deployment.",
      );
    });

    it("ignores other databases when the app needs none", async () => {
      fs.writeFileSync(
        "agent-native.json",
        JSON.stringify({ runtime: { database: { required: false } } }),
      );
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("NOTES_DATABASE_URL", "pglite:example-path");
      await buildApp();
      expect(console.warn).not.toHaveBeenCalled();
    });

    it("doesn't fail a strict build for an uncertain database alone", async () => {
      vi.stubEnv("AGENT_NATIVE_CONFIG_DIAGNOSTICS_FAIL_ON_BUILD", "true");
      vi.stubEnv("BETTER_AUTH_SECRET", signingSecret);
      vi.stubEnv("DATABASE_URL", database);
      vi.stubEnv("NOTES_DATABASE_URL", "pglite:example-path");
      await buildApp();
      expect(console.warn).toHaveBeenCalledOnce();
      vi.stubEnv("DATABASE_URL", undefined);
      vi.stubEnv("NOTES_DATABASE_URL", database);
      await expect(buildApp()).rejects.toThrow("Set DATABASE_URL");
    });

    it("reports only names for local databases, weak secrets and invalid auth URLs", async () => {
      vi.stubEnv("AUTH_DISABLED", "true");
      vi.stubEnv("BETTER_AUTH_SECRET", "fictional-example");
      vi.stubEnv("APP_URL", "invalid-example");
      vi.stubEnv("DATABASE_URL", "pglite:example-path");
      await expect(buildApp()).rejects.toThrow(
        new Error(
          `[agent-native] Production build failed. Point DATABASE_URL to a hosted PostgreSQL database. Authentication is disabled in production. Remove AUTH_DISABLED. BETTER_AUTH_SECRET is too short. APP_URL is not a valid auth URL. ${optOut} ${docs}`,
        ),
      );
      vi.stubEnv("AUTH_DISABLED", undefined);
      vi.stubEnv("DATABASE_URL", undefined);
      vi.stubEnv("NETLIFY_DATABASE_URL", database);
      await buildApp();
      expect(console.warn).toHaveBeenCalledExactlyOnceWith(
        `[agent-native] Warning. BETTER_AUTH_SECRET is too short. APP_URL is not a valid auth URL. ${docs}`,
      );
    });
  });
});
