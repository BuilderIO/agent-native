import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import { defineAction } from "@agent-native/core/action";
import { resetAppConfigForTests } from "@agent-native/core/app-config";
import { addSession, COOKIE_NAME } from "@agent-native/core/server";
import { createDispatchAgentChatPlugin } from "@agent-native/dispatch/server";
import { createApp } from "h3";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";

describe("createDispatchAgentChatPlugin in a built app without actions/ or generated registry", () => {
  const originalCwd = process.cwd();
  const closeHooks: Array<() => void | Promise<void>> = [];
  const adminToken = "built-app-override-admin-token";
  const memberToken = "built-app-override-member-token";
  let emptyAppDir = "";
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    emptyAppDir = fs.mkdtempSync(
      path.join(os.tmpdir(), "dispatch-built-app-no-actions-"),
    );
    process.chdir(emptyAppDir);

    expect(fs.existsSync(path.join(emptyAppDir, "actions"))).toBe(false);
    expect(
      fs.existsSync(
        path.join(emptyAppDir, ".generated", "actions-registry.js"),
      ),
    ).toBe(false);
    expect(
      fs.existsSync(
        path.join(emptyAppDir, ".generated", "actions-registry.ts"),
      ),
    ).toBe(false);

    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_URL", "https://dispatch.example.test");
    vi.stubEnv(
      "BETTER_AUTH_SECRET",
      "dispatch-built-app-overrides-test-secret-0123456789",
    );
    resetAppConfigForTests();

    const customGetDispatchSettings = defineAction({
      description: "App-supplied get-dispatch-settings override",
      schema: z.object({}),
      http: { method: "GET" },
      authorize: (_args, ctx) => ctx?.userEmail === "admin@example.test",
      run: async () => ({
        enabled: true,
        approverEmails: ["override@example.test"],
        source: "app-override",
      }),
    });

    const appOnlyAction = defineAction({
      description: "Non-Dispatch app-only action that must not be mounted",
      schema: z.object({}),
      http: { method: "GET" },
      run: async () => ({ ok: true }),
    });

    app = createApp();
    const plugin = createDispatchAgentChatPlugin({
      actions: {
        "get-dispatch-settings": customGetDispatchSettings,
        "custom-non-dispatch-action": appOnlyAction,
      },
    });

    await plugin({
      h3: app,
      hooks: {
        hook(name: string, callback: () => void | Promise<void>) {
          if (name === "close") closeHooks.push(callback);
        },
        callHook: async () => {},
      },
    });

    await addSession(adminToken, "admin@example.test");
    await addSession(memberToken, "member@example.test");
  });

  afterAll(async () => {
    for (const close of closeHooks) {
      await close();
    }
    process.chdir(originalCwd);
    vi.unstubAllEnvs();
    resetAppConfigForTests();
    if (emptyAppDir) {
      fs.rmSync(emptyAppDir, { recursive: true, force: true });
    }
  });

  it("uses the app-supplied replacement action, keeps unrelated built-in actions working, and ignores unknown action names", async () => {
    const adminHeaders = { cookie: `${COOKIE_NAME}=${adminToken}` };

    const overriddenRes = await app.fetch(
      new Request(
        "https://dispatch.example.test/_agent-native/actions/get-dispatch-settings",
        { headers: adminHeaders },
      ),
    );
    expect(overriddenRes.status).toBe(200);
    await expect(overriddenRes.json()).resolves.toEqual({
      enabled: true,
      approverEmails: ["override@example.test"],
      source: "app-override",
    });

    const builtinRes = await app.fetch(
      new Request(
        "https://dispatch.example.test/_agent-native/actions/list-available-workspace-templates",
        { headers: adminHeaders },
      ),
    );
    expect(builtinRes.status).toBe(200);
    const templates = await builtinRes.json();
    expect(Array.isArray(templates)).toBe(true);

    const unknownRes = await app.fetch(
      new Request(
        "https://dispatch.example.test/_agent-native/actions/custom-non-dispatch-action",
        { headers: adminHeaders },
      ),
    );
    expect(unknownRes.status).toBe(404);
  });

  it("still enforces authentication and permission checks on overridden and built-in actions", async () => {
    const unauthOverridden = await app.fetch(
      new Request(
        "https://dispatch.example.test/_agent-native/actions/get-dispatch-settings",
      ),
    );
    expect(unauthOverridden.status).toBe(401);

    const unauthBuiltin = await app.fetch(
      new Request(
        "https://dispatch.example.test/_agent-native/actions/list-available-workspace-templates",
      ),
    );
    expect(unauthBuiltin.status).toBe(401);

    const badBearer = await app.fetch(
      new Request(
        "https://dispatch.example.test/_agent-native/actions/list-workspace-apps",
        {
          headers: { authorization: "Token not-a-bearer" },
        },
      ),
    );
    expect(badBearer.status).toBe(401);

    const unauthorizedCaller = await app.fetch(
      new Request(
        "https://dispatch.example.test/_agent-native/actions/get-dispatch-settings",
        {
          headers: { cookie: `${COOKIE_NAME}=${memberToken}` },
        },
      ),
    );
    expect(unauthorizedCaller.status).toBe(403);
  });
});
