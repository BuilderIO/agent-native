import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { ActionEntry } from "../agent/production-agent.js";
import { closeDbExec, getDbExec } from "../db/client.js";
import { orgStore } from "../org/schema-store.js";
import {
  configureAgentNativeEmbeddedEnvironment,
  createAgentNativeEmbeddedPlugin,
} from "./embedded.js";
import { getRequestOrgId, getRequestUserEmail } from "./request-context.js";

vi.mock("../deploy/route-discovery.js", () => ({
  getMissingDefaultPlugins: vi.fn(async () => []),
}));

const ORIGINAL_ENV = {
  APP_NAME: process.env.APP_NAME,
  DATABASE_URL: process.env.DATABASE_URL,
  NODE_ENV: process.env.NODE_ENV,
  AGENT_MODE: process.env.AGENT_MODE,
};

function restoreEnv() {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function createNitroApp() {
  return { h3: { "~middleware": [] as any[] } };
}

interface DispatchOptions {
  method?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

async function dispatch(
  nitroApp: any,
  pathname: string,
  { method = "GET", body, headers = {} }: DispatchOptions = {},
) {
  const url = `https://host.test${pathname}`;
  const requestHeaders = new Headers(headers);
  if (body !== undefined && !requestHeaders.has("Content-Type")) {
    requestHeaders.set("Content-Type", "application/json");
  }
  const req = new Request(url, {
    method,
    headers: requestHeaders,
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const responseHeaders = new Headers();
  const event = {
    method,
    url: new URL(url),
    path: pathname,
    context: {},
    req,
    headers: requestHeaders,
    res: {
      status: 200,
      headers: responseHeaders,
    },
    node: {
      req: {
        method,
        url: pathname,
        headers: Object.fromEntries(
          Array.from(requestHeaders.entries()).map(([key, value]) => [
            key.toLowerCase(),
            value,
          ]),
        ),
      },
      res: {
        statusCode: 200,
        setHeader(name: string, value: string) {
          responseHeaders.set(name, value);
        },
      },
    },
  };

  let index = 0;
  const next = async (): Promise<unknown> => {
    const middleware = nitroApp.h3["~middleware"][index++];
    if (!middleware) return { fellThrough: true };
    return middleware(event, next);
  };

  const result = await next();
  return {
    body: result,
    status: event.res.status ?? event.node.res.statusCode,
    headers: responseHeaders,
  };
}

describe("embedded Agent-Native host fixture", () => {
  let tempDir = "";
  const embeddedDatabaseUrl = () => `pglite:${join(tempDir, "embedded")}`;

  beforeAll(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "agent-native-embedded-"));
    process.env.NODE_ENV = "test";
    process.env.AGENT_MODE = "production";
    configureAgentNativeEmbeddedEnvironment({
      databaseUrl: embeddedDatabaseUrl(),
    });
    await orgStore.ready();
    vi.useFakeTimers();
  });

  afterAll(async () => {
    vi.useRealTimers();
    await closeDbExec();
    restoreEnv();
    if (tempDir) rmSync(tempDir, { recursive: true, force: true });
  });

  it("mounts host auth, managed SQL routes, actions, browser sessions, and extensions", async () => {
    let currentUser = {
      userId: "host-user-1",
      email: "alice@host.test",
      name: "Alice Host",
      orgId: "host-org-1",
      orgRole: "admin",
    };
    const actions: Record<string, ActionEntry> = {
      "host-echo": {
        tool: {
          description: "Echo host params and request context",
          parameters: {
            type: "object",
            properties: { value: { type: "string" } },
          },
        },
        run: async (params: Record<string, unknown>) => ({
          params,
          userEmail: getRequestUserEmail(),
          orgId: getRequestOrgId(),
        }),
      } as ActionEntry,
    };
    const nitroApp = createNitroApp();
    const plugin = createAgentNativeEmbeddedPlugin({
      databaseUrl: embeddedDatabaseUrl(),
      auth: async () => currentUser,
      actions,
      agentChat: {
        appId: "embedded-fixture",
        leanPrompt: true,
        systemPrompt: "You are an embedded test agent.",
      },
      sentry: false,
      resources: false,
      onboarding: false,
      integrations: false,
      terminal: false,
      coreRoutes: { extensionTools: true },
    });
    await plugin(nitroApp);

    await getDbExec().execute(`
      CREATE TABLE IF NOT EXISTS organizations (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        created_by TEXT NOT NULL,
        created_at BIGINT NOT NULL,
        allowed_domain TEXT,
        a2a_secret TEXT,
        identity_authority TEXT,
        identity_id TEXT
      )
    `);
    await getDbExec().execute({
      sql: `INSERT INTO organizations (id, name, created_by, created_at, identity_authority, identity_id)
        VALUES (?, ?, ?, ?, NULL, NULL)`,
      args: ["host-org-1", "Host organization", "alice@host.test", Date.now()],
    });

    await getDbExec().execute(`
      CREATE TABLE IF NOT EXISTS org_members (
        id TEXT PRIMARY KEY,
        org_id TEXT NOT NULL,
        email TEXT NOT NULL,
        role TEXT NOT NULL,
        joined_at BIGINT NOT NULL,
        federation_removal_pending_at INTEGER
      )
    `);
    await getDbExec().execute({
      sql: `INSERT INTO org_members (id, org_id, email, role, joined_at)
        VALUES (?, ?, ?, ?, ?)`,
      args: [
        "embedded-org-member-viewer",
        "host-org-1",
        "viewer@host.test",
        "member",
        Date.now(),
      ],
    });

    await expect(
      dispatch(nitroApp, "/_agent-native/actions/host-echo", {
        method: "POST",
        headers: { "X-Agent-Native-CSRF": "1" },
        body: { value: "ok" },
      }),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        params: { value: "ok" },
        userEmail: "alice@host.test",
        orgId: "host-org-1",
      },
    });

    await expect(
      dispatch(nitroApp, "/_agent-native/browser-sessions", {
        method: "POST",
        headers: { "X-Agent-Native-CSRF": "1" },
        body: {
          session: { id: "tab-1", label: "Builder editor" },
          context: {
            route: { name: "builder-editor" },
            resource: { type: "content", id: "content-1" },
          },
          actions: [
            {
              name: "select-element",
              description: "Select an element in the editor",
              schema: { type: "object" },
            },
          ],
        },
      }),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        ok: true,
        session: {
          sessionId: "tab-1",
          label: "Builder editor",
          active: true,
        },
      },
    });

    await expect(
      dispatch(nitroApp, "/_agent-native/browser-sessions"),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        ok: true,
        sessions: [
          {
            sessionId: "tab-1",
            context: {
              resource: { type: "content", id: "content-1" },
            },
            actions: [{ name: "select-element" }],
          },
        ],
      },
    });

    const created = await dispatch(nitroApp, "/_agent-native/extensions", {
      method: "POST",
      headers: { "X-Agent-Native-CSRF": "1" },
      body: {
        name: "Embedded fixture extension",
        description: "Stored through host-auth embedded runtime",
        content: "<div>hello</div>",
      },
    });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      name: "Embedded fixture extension",
      ownerEmail: "alice@host.test",
      orgId: "host-org-1",
    });
    const extensionId = (created.body as { id: string }).id;

    currentUser = {
      ...currentUser,
      email: "ALICE@HOST.TEST",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes`,
        {
          method: "POST",
          headers: { "X-Agent-Native-CSRF": "1" },
          body: {
            id: "case-progress",
            data: { text: "Case-safe private note" },
          },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        id: "case-progress",
        extensionId,
        ownerEmail: "alice@host.test",
        scope: "user",
      },
    });

    currentUser = {
      ...currentUser,
      email: "alice@host.test",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes?scope=user`,
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: [
        expect.objectContaining({
          id: "case-progress",
          owner_email: "alice@host.test",
          data: JSON.stringify({ text: "Case-safe private note" }),
        }),
      ],
    });

    currentUser = {
      ...currentUser,
      email: "ALICE@HOST.TEST",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes/case-progress?scope=user`,
        {
          method: "DELETE",
          headers: { "X-Agent-Native-CSRF": "1" },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: { ok: true },
    });

    currentUser = {
      ...currentUser,
      email: "alice@host.test",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes?scope=user`,
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: [],
    });

    await expect(
      dispatch(nitroApp, `/_agent-native/extensions/${extensionId}`, {
        method: "PUT",
        headers: { "X-Agent-Native-CSRF": "1" },
        body: { visibility: "org" },
      }),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        id: extensionId,
        visibility: "org",
      },
    });

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes`,
        {
          method: "POST",
          headers: { "X-Agent-Native-CSRF": "1" },
          body: {
            id: "content-1",
            scope: "org",
            data: { text: "Shared org note" },
          },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        id: "content-1",
        extensionId,
        scope: "org",
        orgId: "host-org-1",
      },
    });

    const rows = await dispatch(
      nitroApp,
      `/_agent-native/extensions/data/${extensionId}/notes?scope=org`,
    );
    expect(rows.status).toBe(200);
    expect(rows.body).toEqual([
      expect.objectContaining({
        id: "content-1",
        tool_id: extensionId,
        scope: "org",
        org_id: "host-org-1",
        data: JSON.stringify({ text: "Shared org note" }),
      }),
    ]);

    currentUser = {
      userId: "host-user-2",
      email: "viewer@host.test",
      name: "Viewer Host",
      orgId: "host-org-1",
      orgRole: "member",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes?scope=org`,
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: [
        expect.objectContaining({
          id: "content-1",
          data: JSON.stringify({ text: "Shared org note" }),
        }),
      ],
    });

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes`,
        {
          method: "POST",
          headers: { "X-Agent-Native-CSRF": "1" },
          body: {
            id: "viewer-write",
            scope: "org",
            data: { text: "Should be rejected" },
          },
        },
      ),
    ).resolves.toMatchObject({
      status: 403,
      body: {
        error: expect.stringContaining("Requires editor role"),
      },
    });

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes/content-1?scope=org`,
        {
          method: "DELETE",
          headers: { "X-Agent-Native-CSRF": "1" },
        },
      ),
    ).resolves.toMatchObject({
      status: 403,
      body: {
        error: expect.stringContaining("Requires editor role"),
      },
    });

    const afterViewerDelete = await dispatch(
      nitroApp,
      `/_agent-native/extensions/data/${extensionId}/notes?scope=org`,
    );
    expect(afterViewerDelete.status).toBe(200);
    expect(afterViewerDelete.body).toEqual([
      expect.objectContaining({
        id: "content-1",
        data: JSON.stringify({ text: "Shared org note" }),
      }),
    ]);

    await getDbExec().execute({
      sql: `INSERT INTO tool_shares (id, resource_id, principal_type, principal_id, role, created_by, created_at)
        VALUES (?, ?, 'user', ?, 'editor', ?, now())`,
      args: [
        "embedded-extension-editor-share",
        extensionId,
        "editor@host.test",
        "alice@host.test",
      ],
    });
    currentUser = {
      userId: "host-user-3",
      email: "editor@host.test",
      name: "Editor Host",
      orgId: "host-org-1",
      orgRole: "member",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes`,
        {
          method: "POST",
          headers: { "X-Agent-Native-CSRF": "1" },
          body: {
            id: "editor-write",
            scope: "org",
            data: { text: "Editor write" },
          },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        id: "editor-write",
        extensionId,
        scope: "org",
        orgId: "host-org-1",
      },
    });

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes/editor-write?scope=org`,
        {
          method: "DELETE",
          headers: { "X-Agent-Native-CSRF": "1" },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: { ok: true },
    });

    await getDbExec().execute({
      sql: `INSERT INTO tool_shares (id, resource_id, principal_type, principal_id, role, created_by, created_at)
        VALUES (?, ?, 'user', ?, 'admin', ?, now())`,
      args: [
        "embedded-extension-admin-share",
        extensionId,
        "admin@host.test",
        "alice@host.test",
      ],
    });
    currentUser = {
      userId: "host-user-4",
      email: "admin@host.test",
      name: "Admin Host",
      orgId: "host-org-1",
      orgRole: "member",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes`,
        {
          method: "POST",
          headers: { "X-Agent-Native-CSRF": "1" },
          body: {
            id: "admin-write",
            scope: "org",
            data: { text: "Admin write" },
          },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: {
        id: "admin-write",
        extensionId,
        scope: "org",
      },
    });

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes/admin-write?scope=org`,
        {
          method: "DELETE",
          headers: { "X-Agent-Native-CSRF": "1" },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: { ok: true },
    });

    currentUser = {
      userId: "host-user-5",
      email: "stranger@other.test",
      name: "Stranger Host",
      orgId: "other-org-1",
      orgRole: "member",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes?scope=org`,
      ),
    ).resolves.toMatchObject({
      status: 404,
      body: { error: "Extension not found" },
    });

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes`,
        {
          method: "POST",
          headers: { "X-Agent-Native-CSRF": "1" },
          body: {
            id: "stranger-write",
            scope: "org",
            data: { text: "Should be rejected" },
          },
        },
      ),
    ).resolves.toMatchObject({
      status: 404,
      body: { error: "Extension not found" },
    });

    currentUser = {
      userId: "host-user-1",
      email: "alice@host.test",
      name: "Alice Host",
      orgId: "host-org-1",
      orgRole: "admin",
    };

    await expect(
      dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes/content-1?scope=org`,
        {
          method: "DELETE",
          headers: { "X-Agent-Native-CSRF": "1" },
        },
      ),
    ).resolves.toMatchObject({
      status: 200,
      body: { ok: true },
    });
    await getDbExec().execute({
      sql: `DELETE FROM tool_shares WHERE id IN (?, ?)`,
      args: [
        "embedded-extension-editor-share",
        "embedded-extension-admin-share",
      ],
    });
    for (const email of ["editor@host.test", "admin@host.test"]) {
      currentUser = { ...currentUser, email, orgRole: "member" };
      const denied = await dispatch(
        nitroApp,
        `/_agent-native/extensions/data/${extensionId}/notes`,
        {
          method: "POST",
          headers: { "X-Agent-Native-CSRF": "1" },
          body: {
            id: "revoked-write",
            scope: "org",
            data: { text: "Must not persist" },
          },
        },
      );
      expect(denied.status).toBe(404);
    }
    const revokedWrites = await getDbExec().execute({
      sql: `SELECT id FROM tool_data WHERE tool_id = ? AND id = ?`,
      args: [extensionId, "revoked-write"],
    });
    expect(revokedWrites.rows).toEqual([]);
  }, 15_000);
});
