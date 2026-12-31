import { mockEvent } from "h3";
import { describe, expect, it, vi } from "vitest";

import { getAppConfig } from "../../app-config/index.js";
import { mountWebMcpActionRoutes } from "../../server/action-routes.js";
import getEmailLogBody from "./get-email-log-body.js";

const rows = vi.hoisted(
  () => [] as Array<{ id: string; orgId: string; app: string }>,
);

vi.mock("../../db/client.js", async (importOriginal) => {
  const { storeLedgerResult } =
    await import("../../db/store-ledger.test-helpers.js");
  const db = {
    execute: async (q: string | { sql: string; args?: unknown[] }) => {
      const sql = typeof q === "string" ? q : q.sql;
      const ledger = storeLedgerResult(sql);
      if (ledger) return ledger;
      if (typeof q === "string" || !sql.includes("FROM email_log")) {
        return { rows: [] };
      }
      const [id, orgId, app] = q.args ?? [];
      return {
        rows: rows
          .filter((r) => r.id === id && r.orgId === orgId && r.app === app)
          .map(() => ({ html_body: null, text_body: null })),
      };
    },
  };
  return {
    ...(await importOriginal<typeof import("../../db/client.js")>()),
    getEnclosingTransactionDbExec: () => undefined,
    getDbExec: () => db,
  };
});

vi.mock("../../db/ddl-guard.js", () => ({
  ensureTableExists: vi.fn(async () => undefined),
  ensureColumnExists: vi.fn(async () => undefined),
  ensureIndexExists: vi.fn(async () => undefined),
}));

vi.mock("../authorize.js", () => ({
  authorizeTransactionalEmailRead: async () => true,
}));

vi.mock("../../server/framework-request-handler.js", () => ({
  getH3App: (app: unknown) => app,
}));

async function invoke(id: string) {
  const handlers = new Map<string, (event: unknown) => Promise<unknown>>();
  mountWebMcpActionRoutes(
    {
      use: (path: string, handler: (event: unknown) => Promise<unknown>) =>
        handlers.set(path, handler),
    },
    { "get-email-log-body": getEmailLogBody as any },
    {
      getOwnerFromEvent: async () => "admin@example.com",
      resolveOrgId: async () => "org-1",
    },
  );
  const path = "/_agent-native/webmcp/actions/get-email-log-body";
  const event = mockEvent(`http://app.example.com${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id }),
  });
  const body = await handlers.get(path)!(event);
  return { status: event.res.status ?? 200, body };
}

describe("get-email-log-body through the WebMCP action route", () => {
  const app = () => getAppConfig().app.slug ?? "unknown";

  it.each([
    ["a missing id", () => []],
    [
      "another organization's row",
      () => [{ id: "log-1", orgId: "org-2", app: app() }],
    ],
    [
      "another app's row",
      () => [{ id: "log-1", orgId: "org-1", app: `${app()}-other` }],
    ],
  ])("answers 404 not_found for %s", async (_label, seed) => {
    rows.splice(0, rows.length, ...seed());

    expect(await invoke("log-1")).toEqual({
      status: 404,
      body: { error: "Email log entry not found", errorCode: "not_found" },
    });
  });

  it("returns null bodies for a row that recorded none", async () => {
    rows.splice(0, rows.length, { id: "log-1", orgId: "org-1", app: app() });

    expect(await invoke("log-1")).toEqual({
      status: 200,
      body: { htmlBody: null, textBody: null },
    });
  });
});
