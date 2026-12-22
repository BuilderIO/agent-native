import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { sessionResolutionFailure } from "./session-resolution-errors.js";

const mocks = vi.hoisted(() => ({
  awaitBootstrap: vi.fn(async () => {}),
  captureError: vi.fn(),
  setResponseHeader: vi.fn(),
  emitter: { on: vi.fn() },
  execute: vi.fn(),
  getH3App: vi.fn(),
  getSession: vi.fn(async () => ({ email: "owner@example.com" })),
  getOrgContext: vi.fn(async () => null),
  hasCollabState: vi.fn(),
  resolveAccess: vi.fn(),
  assertAccess: vi.fn(),
  readCollabBody: vi.fn(async (event: { body?: unknown }) => event.body ?? {}),
  postAwareness: vi.fn(async () => ({ ok: true })),
  getActiveUsers: vi.fn(async () => ({ users: [] })),
  getCollabState: vi.fn(async () => ({ state: "" })),
  postCollabUpdate: vi.fn(async () => ({ ok: true })),
  postCollabText: vi.fn(async () => ({ ok: true })),
  postCollabSearchReplace: vi.fn(async () => ({ ok: true })),
  postCollabJson: vi.fn(async () => ({ ok: true })),
  getCollabJson: vi.fn(async () => ({ data: {} })),
  postCollabPatch: vi.fn(async () => ({ ok: true })),
  seedFromText: vi.fn(),
  seedFromJson: vi.fn(),
  recordChange: vi.fn(),
  runWithRequestContext: vi.fn(
    async (_context: unknown, callback: () => unknown) => callback(),
  ),
  transaction: null as
    | null
    | ((
        run: (tx: { execute: typeof mocks.execute }) => Promise<unknown>,
      ) => Promise<unknown>),
  use: vi.fn(),
}));

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  getMethod: (event: { method: string }) => event.method,
  setResponseHeader: mocks.setResponseHeader,
  setResponseStatus: (event: { status?: number }, status: number) => {
    event.status = status;
  },
}));

vi.mock("../collab/awareness.js", () => ({
  postAwareness: mocks.postAwareness,
  getActiveUsers: mocks.getActiveUsers,
}));
vi.mock("../collab/payload.js", () => ({
  DEFAULT_COLLAB_MAX_PAYLOAD_BYTES: 2 * 1024 * 1024,
  readCollabBody: mocks.readCollabBody,
}));
vi.mock("../collab/emitter.js", () => ({
  getCollabEmitter: () => mocks.emitter,
}));
vi.mock("../collab/routes.js", () => ({
  getCollabState: mocks.getCollabState,
  postCollabUpdate: mocks.postCollabUpdate,
  postCollabText: mocks.postCollabText,
  postCollabSearchReplace: mocks.postCollabSearchReplace,
}));
vi.mock("../collab/storage.js", () => ({
  hasCollabState: mocks.hasCollabState,
}));
vi.mock("../collab/struct-routes.js", () => ({
  postCollabJson: mocks.postCollabJson,
  getCollabJson: mocks.getCollabJson,
  postCollabPatch: mocks.postCollabPatch,
}));
vi.mock("../collab/ydoc-manager.js", () => ({
  CollabWriteBusyError: class CollabWriteBusyError extends Error {},
  seedFromText: mocks.seedFromText,
  seedFromJson: mocks.seedFromJson,
}));
vi.mock("../db/client.js", () => ({
  getEnclosingTransactionDbExec: () => undefined,
  getDbExec: () => ({
    execute: mocks.execute,
    ...(mocks.transaction ? { transaction: mocks.transaction } : {}),
  }),
  withDbExec: (_exec: unknown, run: () => unknown) => run(),
}));
vi.mock("../org/context.js", () => ({
  getOrgContext: mocks.getOrgContext,
}));
vi.mock("../sharing/access.js", () => ({
  resolveAccess: mocks.resolveAccess,
  assertAccess: mocks.assertAccess,
}));
vi.mock("./auth.js", () => ({
  getSession: mocks.getSession,
}));
vi.mock("./capture-error.js", () => ({
  captureError: mocks.captureError,
}));
vi.mock("./core-routes-plugin.js", () => ({
  FRAMEWORK_ROUTE_PREFIX: "/_agent-native",
}));
vi.mock("./framework-request-handler.js", () => ({
  awaitBootstrap: mocks.awaitBootstrap,
  getH3App: mocks.getH3App,
}));
vi.mock("./poll.js", () => ({
  recordChange: mocks.recordChange,
}));
vi.mock("./request-context.js", () => ({
  runWithRequestContext: mocks.runWithRequestContext,
}));

import {
  createCollabPlugin,
  type CollabPluginOptions,
} from "./collab-plugin.js";

function makeEvent(docId = "design-file-1") {
  return {
    method: "GET",
    url: new URL(`http://localhost/${docId}/state`),
    headers: new Headers(),
    context: {},
  };
}

async function mountCollabHandler(
  options: Partial<CollabPluginOptions> = {},
): Promise<(event: unknown) => Promise<unknown>> {
  const app = { use: mocks.use };
  mocks.getH3App.mockReturnValue(app);
  await createCollabPlugin({
    table: "design_files",
    contentColumn: "content",
    idColumn: "id",
    access: { mode: "all-authenticated" },
    ...options,
  })({});
  return mocks.use.mock.calls.at(-1)?.[1] as (
    event: unknown,
  ) => Promise<unknown>;
}

beforeEach(() => {
  vi.useFakeTimers();
  mocks.use.mockReset();
  mocks.getH3App.mockReset();
  mocks.execute.mockReset().mockResolvedValue({
    rows: [{ content: "legacy design" }],
    rowsAffected: 0,
  });
  mocks.transaction = null;
  mocks.hasCollabState.mockReset().mockResolvedValue(false);
  mocks.seedFromText.mockReset().mockResolvedValue(undefined);
  mocks.seedFromJson.mockReset().mockResolvedValue(undefined);
  mocks.getSession.mockResolvedValue({ email: "owner@example.com" });
  mocks.getOrgContext.mockResolvedValue(null);
  mocks.resolveAccess.mockReset();
  mocks.assertAccess.mockReset();
  mocks.runWithRequestContext.mockImplementation(
    async (_context: unknown, callback: () => unknown) => callback(),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe("collab lazy source seeding", () => {
  it.each([
    { code: "57014", status: 503 },
    { code: "42501", status: 500 },
  ])(
    "refuses collaboration before using an unreadable org: $code",
    async ({ code }) => {
      const cause = Object.assign(new Error("Fake membership failure"), {
        code,
      });
      const error = sessionResolutionFailure(cause);
      mocks.getOrgContext.mockRejectedValue(error);
      const handler = await mountCollabHandler();
      await expect(handler(makeEvent())).rejects.toBe(error);
      expect(mocks.runWithRequestContext).not.toHaveBeenCalled();
      expect(mocks.execute).not.toHaveBeenCalled();
      expect(mocks.getCollabState).not.toHaveBeenCalled();
      expect(mocks.postCollabUpdate).not.toHaveBeenCalled();
    },
  );

  it("does not scan source rows during plugin startup", async () => {
    await mountCollabHandler();
    await vi.advanceTimersByTimeAsync(1000);

    expect(mocks.execute).not.toHaveBeenCalled();
    expect(mocks.seedFromText).not.toHaveBeenCalled();
  });

  it("coalesces twelve simultaneous first requests into one indexed source read", async () => {
    let releaseSeed!: () => void;
    const seedReady = new Promise<void>((resolve) => {
      releaseSeed = resolve;
    });
    mocks.seedFromText.mockImplementation(async () => seedReady);
    const handler = await mountCollabHandler();

    const requests = Array.from({ length: 12 }, () => handler(makeEvent()));
    await vi.waitFor(() => expect(mocks.execute).toHaveBeenCalledOnce());

    expect(mocks.execute).toHaveBeenCalledWith({
      sql: "SELECT content FROM design_files WHERE id = ?",
      args: ["design-file-1"],
    });
    expect(mocks.seedFromText).toHaveBeenCalledOnce();

    releaseSeed();
    await Promise.all(requests);
    expect(mocks.getCollabState).toHaveBeenCalledTimes(12);
  });

  it("does not open a seed transaction for an already-seeded document", async () => {
    mocks.hasCollabState.mockResolvedValue(true);
    mocks.transaction = vi.fn(async () => {
      throw new Error("seed lock should not be requested");
    });
    const handler = await mountCollabHandler();

    await expect(handler(makeEvent())).resolves.toEqual({ state: "" });

    expect(mocks.transaction).not.toHaveBeenCalled();
    expect(mocks.execute).not.toHaveBeenCalled();
    expect(mocks.seedFromText).not.toHaveBeenCalled();
  });

  it("uses the reverse mapping for a keyed source read", async () => {
    mocks.execute.mockResolvedValue({
      rows: [{ content: "legacy design" }],
      rowsAffected: 0,
    });
    const handler = await mountCollabHandler({
      resolveSourceIdFromCollabDocumentId: (docId) =>
        docId.startsWith("dash-") ? docId.slice("dash-".length) : docId,
    });

    await handler(makeEvent("dash-design-file-1"));

    expect(mocks.execute).toHaveBeenCalledWith({
      sql: "SELECT content FROM design_files WHERE id = ?",
      args: ["design-file-1"],
    });
    expect(mocks.seedFromText).toHaveBeenCalledWith(
      "dash-design-file-1",
      "legacy design",
    );
  });

  it("normalizes numeric source IDs in the reverse mapping", async () => {
    mocks.execute.mockResolvedValue({
      rows: [{ content: "legacy design" }],
      rowsAffected: 0,
    });
    const handler = await mountCollabHandler({
      resolveSourceIdFromCollabDocumentId: (docId) =>
        docId.startsWith("dash-") ? docId.slice("dash-".length) : docId,
    });

    await handler(makeEvent("dash-0"));

    expect(mocks.execute).toHaveBeenCalledWith({
      sql: "SELECT content FROM design_files WHERE id = ?",
      args: ["0"],
    });
    expect(mocks.seedFromText).toHaveBeenCalledWith("dash-0", "legacy design");
  });

  it("coalesces first seeds across independent plugin instances", async () => {
    let seeded = false;
    let releaseSeed!: () => void;
    const seedReady = new Promise<void>((resolve) => {
      releaseSeed = resolve;
    });
    let transactionTail = Promise.resolve();

    mocks.hasCollabState.mockImplementation(async () => seeded);
    mocks.seedFromText.mockImplementation(async () => {
      await seedReady;
      seeded = true;
    });
    mocks.execute.mockImplementation(async (query) => {
      if (
        typeof query === "object" &&
        query?.sql ===
          "SELECT pg_try_advisory_xact_lock(hashtextextended(?, 0)) AS acquired"
      ) {
        return { rows: [{ acquired: true }], rowsAffected: 0 };
      }
      return { rows: [{ content: "legacy design" }], rowsAffected: 0 };
    });
    mocks.transaction = vi.fn(async (run) => {
      const previous = transactionTail;
      let release!: () => void;
      transactionTail = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      try {
        return await run({ execute: mocks.execute });
      } finally {
        release();
      }
    });

    const handlers: Array<(event: unknown) => Promise<unknown>> = [];
    for (let index = 0; index < 12; index += 1) {
      handlers.push(await mountCollabHandler());
    }
    const requests = handlers.map((handler) => handler(makeEvent()));
    await vi.waitFor(() => expect(mocks.transaction).toHaveBeenCalledTimes(12));
    await vi.waitFor(() => expect(mocks.seedFromText).toHaveBeenCalledOnce());

    expect(
      mocks.execute.mock.calls.filter(
        ([query]) =>
          typeof query === "object" &&
          query?.sql === "SELECT content FROM design_files WHERE id = ?",
      ),
    ).toHaveLength(1);
    releaseSeed();
    await Promise.all(requests);
    expect(
      mocks.execute.mock.calls.filter(
        ([query]) =>
          typeof query === "object" &&
          query?.sql ===
            "SELECT pg_try_advisory_xact_lock(hashtextextended(?, 0)) AS acquired",
      ),
    ).toHaveLength(12);
    expect(mocks.getCollabState).toHaveBeenCalledTimes(12);
  });

  it("backs off when another instance owns the seed lock", async () => {
    let lockAttempts = 0;
    mocks.execute.mockImplementation(async (query) => {
      if (
        typeof query === "object" &&
        query?.sql ===
          "SELECT pg_try_advisory_xact_lock(hashtextextended(?, 0)) AS acquired"
      ) {
        lockAttempts += 1;
        return {
          rows: [{ acquired: lockAttempts > 1 ? "t" : "f" }],
          rowsAffected: 0,
        };
      }
      return { rows: [{ content: "legacy design" }], rowsAffected: 0 };
    });
    mocks.transaction = vi.fn(async (run) => run({ execute: mocks.execute }));

    const handler = await mountCollabHandler();
    const request = handler(makeEvent());
    await vi.waitFor(() => expect(lockAttempts).toBe(1));
    expect(
      mocks.execute.mock.calls.filter(
        ([query]) =>
          typeof query === "object" &&
          query?.sql === "SELECT content FROM design_files WHERE id = ?",
      ),
    ).toHaveLength(0);

    await vi.advanceTimersByTimeAsync(25);
    await request;

    expect(lockAttempts).toBe(2);
    expect(
      mocks.execute.mock.calls.filter(
        ([query]) =>
          typeof query === "object" &&
          query?.sql === "SELECT content FROM design_files WHERE id = ?",
      ),
    ).toHaveLength(1);
    expect(mocks.seedFromText).toHaveBeenCalledOnce();
  });

  it("authorizes a resource before reading its source content", async () => {
    mocks.resolveAccess.mockResolvedValue(null);
    const handler = await mountCollabHandler({
      access: {
        mode: "resource",
        resourceType: "design",
        resolveResourceId: () => "design-1",
      },
    });

    await expect(handler(makeEvent())).resolves.toEqual({ error: "Not found" });
    expect(mocks.execute).not.toHaveBeenCalled();
  });

  it("answers a transient database failure during access with a sanitized 503", async () => {
    const diagnostic =
      "server login has been failing, cached error: the database system is in recovery mode (server_login_retry)";
    const cause = Object.assign(new Error(diagnostic), { code: "57P03" });
    mocks.resolveAccess.mockRejectedValue(cause);
    const handler = await mountCollabHandler({
      access: {
        mode: "resource",
        resourceType: "design",
        resolveResourceId: () => "design-1",
      },
    });
    const event = makeEvent() as ReturnType<typeof makeEvent> & {
      status?: number;
    };

    const response = await handler(event);

    expect(event.status).toBe(503);
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      event,
      "Retry-After",
      "5",
    );
    expect(response).toEqual({
      error: "The database is temporarily unavailable. Please retry.",
      code: "database_unavailable",
    });
    expect(JSON.stringify(response)).not.toContain("server_login_retry");
    expect(mocks.captureError).toHaveBeenCalledOnce();
    expect(mocks.captureError).toHaveBeenCalledWith(
      expect.objectContaining({ cause }),
      expect.objectContaining({
        route: "/_agent-native/collab/:docId/:action",
        errorMessagePolicy: "omit",
        tags: expect.objectContaining({ failureClass: "transient-database" }),
      }),
    );
    expect(mocks.getCollabState).not.toHaveBeenCalled();
  });

  it("answers a write to a busy document with a retryable 503", async () => {
    const { CollabWriteBusyError } = await import("../collab/ydoc-manager.js");
    mocks.postCollabUpdate.mockRejectedValue(
      new CollabWriteBusyError("design-file-1"),
    );
    const handler = await mountCollabHandler();
    const event = {
      ...makeEvent(),
      method: "POST",
      url: new URL("http://localhost/design-file-1/update"),
    } as ReturnType<typeof makeEvent> & { status?: number };

    const response = await handler(event);

    expect(event.status).toBe(503);
    expect(mocks.setResponseHeader).toHaveBeenCalledWith(
      event,
      "Retry-After",
      "1",
    );
    expect(response).toMatchObject({ code: "document_busy" });
    expect(mocks.captureError).not.toHaveBeenCalled();
  });

  it("rethrows a connection-like error with no database provenance", async () => {
    const error = new Error("Connection terminated unexpectedly");
    mocks.resolveAccess.mockRejectedValue(error);
    const handler = await mountCollabHandler({
      access: {
        mode: "resource",
        resourceType: "design",
        resolveResourceId: () => "design-1",
      },
    });
    const event = makeEvent();

    await expect(handler(event)).rejects.toBe(error);

    expect(mocks.captureError).not.toHaveBeenCalled();
    expect(mocks.setResponseHeader).not.toHaveBeenCalledWith(
      event,
      "Retry-After",
      expect.anything(),
    );
    expect(mocks.getCollabState).not.toHaveBeenCalled();
  });

  it("allows viewers to post resource awareness within the payload limit", async () => {
    mocks.resolveAccess.mockResolvedValue({
      resource: { ownerEmail: "owner@example.com", orgId: "org-1" },
    });
    const handler = await mountCollabHandler({
      access: {
        mode: "resource",
        resourceType: "design",
        resolveResourceId: () => "design-1",
      },
    });
    const event = makeEvent();
    event.method = "POST";
    event.url = new URL("http://localhost/design-file-1/awareness");
    event.headers.set("content-length", "128");

    await expect(handler(event)).resolves.toEqual({ ok: true });

    expect(mocks.resolveAccess).toHaveBeenCalledWith(
      "design",
      "design-1",
      undefined,
      { skipResourceBody: true },
    );
    expect(mocks.assertAccess).not.toHaveBeenCalled();
    expect(mocks.postAwareness).toHaveBeenCalledOnce();
    expect(event.context._collabAwarenessScope).toEqual({
      resourceType: "design",
      resourceId: "design-1",
      owner: "owner@example.com",
      orgId: "org-1",
    });
    expect(event.context._collabMaxPayloadBytes).toBe(2 * 1024 * 1024);
  });

  it("accepts a stale awareness clear after its resource is deleted", async () => {
    const handler = await mountCollabHandler({
      maxPayloadBytes: 64,
      access: {
        mode: "resource",
        resourceType: "design",
        resolveResourceId: () => null,
      },
    });
    const event = makeEvent();
    event.method = "POST";
    event.url = new URL("http://localhost/design-file-1/awareness");
    event.body = { state: null };

    await expect(handler(event)).resolves.toBeNull();

    expect(event.status).toBe(204);
    expect(mocks.readCollabBody).toHaveBeenCalledWith(event);
    expect(event.context._collabMaxPayloadBytes).toBe(64);
    expect(mocks.postAwareness).not.toHaveBeenCalled();
  });

  it("keeps presence writes to a deleted resource as not found", async () => {
    const handler = await mountCollabHandler({
      access: {
        mode: "resource",
        resourceType: "design",
        resolveResourceId: () => null,
      },
    });
    const event = makeEvent();
    event.method = "POST";
    event.url = new URL("http://localhost/design-file-1/awareness");
    event.body = { state: JSON.stringify({ visible: true }) };

    await expect(handler(event)).resolves.toEqual({ error: "Not found" });

    expect(event.status).toBe(404);
    expect(mocks.postAwareness).not.toHaveBeenCalled();
  });

  it("maps a JSON collab id back to its source row", async () => {
    mocks.execute.mockResolvedValue({
      rows: [{ config: '{"title":"Legacy dashboard"}' }],
      rowsAffected: 0,
    });
    const handler = await mountCollabHandler({
      table: "dashboards",
      contentColumn: "config",
      contentType: "json",
      resolveSourceIdFromCollabDocumentId: (docId: string) =>
        docId.startsWith("dash-") ? docId.slice("dash-".length) : docId,
    });

    await handler(makeEvent("dash-dashboard-1"));

    expect(mocks.execute).toHaveBeenCalledWith({
      sql: "SELECT config FROM dashboards WHERE id = ?",
      args: ["dashboard-1"],
    });
    expect(mocks.seedFromJson).toHaveBeenCalledWith(
      "dash-dashboard-1",
      { title: "Legacy dashboard" },
      "data",
      "map",
    );
  });

  it("fails loudly when a JSON source row is unreadable", async () => {
    mocks.execute.mockResolvedValue({
      rows: [{ config: "" }],
      rowsAffected: 0,
    });
    const handler = await mountCollabHandler({
      table: "dashboards",
      contentColumn: "config",
      contentType: "json",
    });

    await expect(handler(makeEvent("dashboard-1"))).rejects.toThrow(
      /contains invalid JSON/,
    );
    expect(mocks.seedFromJson).not.toHaveBeenCalled();
  });
});
