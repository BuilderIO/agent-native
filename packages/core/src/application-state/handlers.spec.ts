import { describe, it, expect, vi, beforeEach } from "vitest";

import { scopeAppStateSessionId } from "./session-id.js";

const USER_SESSION = scopeAppStateSessionId("user@example.com", null);

const mockAppStateGet = vi.fn();
const mockAppStateGetManyEntries = vi.fn();
const mockAppStatePut = vi.fn();
const mockAppStateCompareAndSet = vi.fn();
const mockAppStateDelete = vi.fn();
const mockAppStateList = vi.fn();
const mockAppStateDeleteByPrefix = vi.fn();

vi.mock("./store.js", () => ({
  appStateGet: (...args: any[]) => mockAppStateGet(...args),
  appStateGetManyEntries: (...args: any[]) =>
    mockAppStateGetManyEntries(...args),
  appStatePut: (...args: any[]) => mockAppStatePut(...args),
  appStateCompareAndSet: (...args: any[]) => mockAppStateCompareAndSet(...args),
  appStateDelete: (...args: any[]) => mockAppStateDelete(...args),
  appStateList: (...args: any[]) => mockAppStateList(...args),
  appStateDeleteByPrefix: (...args: any[]) =>
    mockAppStateDeleteByPrefix(...args),
}));

vi.mock("../server/auth.js", () => ({
  getSession: vi.fn().mockResolvedValue({ email: "user@example.com" }),
}));

const mockGetOrgContext = vi.fn(
  async (
    _event?: unknown,
  ): Promise<{ orgId: string | null; email?: string }> => ({
    orgId: null,
  }),
);
const mockHasForbiddenOrgScope = vi.fn((_event?: unknown) => false);
const mockHasOrgScopeResolutionUnavailable = vi.fn((_event?: unknown) => false);
const mockGetOrgScopeResolutionError = vi.fn((_event?: unknown) => undefined);

vi.mock("../org/context.js", () => ({
  getOrgContext: (event: unknown) => mockGetOrgContext(event),
  hasForbiddenOrgScope: (event: unknown) => mockHasForbiddenOrgScope(event),
  hasOrgScopeResolutionUnavailable: (event: unknown) =>
    mockHasOrgScopeResolutionUnavailable(event),
  getOrgScopeResolutionError: (event: unknown) =>
    mockGetOrgScopeResolutionError(event),
}));

let lastStatus = 200;
const lastHeaders: Record<string, string> = {};

vi.mock("h3", () => ({
  defineEventHandler: (handler: unknown) => handler,
  createError: (opts: { statusMessage: string; statusCode: number }) =>
    Object.assign(new Error(opts.statusMessage), opts),
  readBody: (event: unknown) =>
    Promise.resolve((event as { _body?: unknown })._body),
  getRouterParam: (event: unknown, key: string) =>
    (event as { _params?: Record<string, string> })._params?.[key],
  getQuery: (event: unknown) =>
    (event as { _query?: Record<string, unknown> })._query ?? {},
  getHeader: (event: unknown, name: string) =>
    (event as { _headers?: Record<string, string> })._headers?.[
      name.toLowerCase()
    ],
  setResponseStatus: (_event: unknown, code: number) => {
    lastStatus = code;
  },
  setResponseHeader: (_event: unknown, name: string, value: string) => {
    lastHeaders[name.toLowerCase()] = value;
  },
}));

import {
  defineAppConfig,
  resetAppConfigForTests,
} from "../app-config/index.js";
import { saveRevisionOf } from "../save-conflict/index.js";
import { getSession } from "../server/auth.js";
import {
  APP_STATE_ANONYMOUS_OWNER_CONTEXT_KEY,
  APP_STATE_READ_FILTER_CONTEXT_KEY,
  getState,
  resolveAppStateOrgId,
  getStateMany,
  MAX_APP_STATE_BATCH_KEYS,
  MAX_APP_STATE_BATCH_WRITES,
  putState,
  putStateMany,
  compareAndSetState,
  deleteState,
  listComposeDrafts,
  getComposeDraft,
  putComposeDraft,
  saveComposeDraft,
  deleteComposeDraft,
  deleteAllComposeDrafts,
} from "./handlers.js";

describe("application-state handlers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    lastStatus = 200;
    mockGetOrgContext.mockResolvedValue({ orgId: null });
    mockHasForbiddenOrgScope.mockReturnValue(false);
    mockHasOrgScopeResolutionUnavailable.mockReturnValue(false);
    mockGetOrgScopeResolutionError.mockReturnValue(undefined);
    vi.mocked(getSession).mockResolvedValue({
      email: "user@example.com",
    } as any);
  });

  it("requires the same authenticated actor when taking scope into a nested request", async () => {
    const event = {} as Parameters<typeof resolveAppStateOrgId>[0];
    mockGetOrgContext.mockResolvedValueOnce({ email: "", orgId: null });
    await expect(
      resolveAppStateOrgId(event, "owner@example.test"),
    ).rejects.toMatchObject({ statusCode: 403 });
    mockGetOrgContext.mockResolvedValueOnce({
      email: "other@example.test",
      orgId: "team",
    });
    await expect(
      resolveAppStateOrgId(event, "owner@example.test"),
    ).rejects.toMatchObject({ statusCode: 403 });
    mockGetOrgContext.mockResolvedValueOnce({
      email: "Owner@example.test",
      orgId: null,
    });
    await expect(
      resolveAppStateOrgId(event, "owner@example.test"),
    ).resolves.toBeNull();
    expect(mockAppStateGet).not.toHaveBeenCalled();
  });

  describe("safeKey", () => {
    it("strips special characters from keys", async () => {
      mockAppStateGet.mockResolvedValue(null);

      const event = { _params: { key: "test!@#$%^&*()" }, _headers: {} };
      await getState(event);

      expect(mockAppStateGet).toHaveBeenCalledWith(USER_SESSION, "test");
    });

    it("preserves alphanumeric, hyphens, underscores, and colons", async () => {
      mockAppStateGet.mockResolvedValue(null);

      const event = { _params: { key: "my-key_123:tab-1" }, _headers: {} };
      await getState(event);

      expect(mockAppStateGet).toHaveBeenCalledWith(
        USER_SESSION,
        "my-key_123:tab-1",
      );
    });
  });

  it.each([null, "team"])(
    "applies the request filter to normalized keys without changing other requests (org %s)",
    async (orgId) => {
      mockGetOrgContext.mockResolvedValue({ orgId });
      const storageSession = scopeAppStateSessionId("user@example.com", orgId);
      const value = { example: true };
      const filter = vi.fn(
        (_session: string, key: string, _value: unknown) =>
          key !== "restricted",
      );
      const context = { [APP_STATE_READ_FILTER_CONTEXT_KEY]: filter };
      mockAppStateGet.mockResolvedValue(value);
      mockAppStateGetManyEntries.mockResolvedValue([
        { key: "restricted", value },
        { key: "navigation", value },
      ]);
      const single = { _params: { key: "restric!ted" } };
      const batch = { _query: { keys: ["restric!ted,navigation", "missing"] } };
      await expect(
        Promise.all([
          getState({ ...single, context }),
          getStateMany({ ...batch, context }),
          getState(single),
          getStateMany(batch),
        ]),
      ).resolves.toEqual([
        null,
        { values: { navigation: value }, missing: ["restricted", "missing"] },
        value,
        {
          values: { restricted: value, navigation: value },
          missing: ["missing"],
        },
      ]);
      expect(filter).toHaveBeenCalledWith(
        "user@example.com",
        "restricted",
        value,
      );
      expect(filter).toHaveBeenCalledTimes(3);
      expect(mockAppStateGet).toHaveBeenCalledWith(
        storageSession,
        "restricted",
      );
      expect(mockAppStateGetManyEntries).toHaveBeenCalledWith(storageSession, [
        "restricted",
        "navigation",
        "missing",
      ]);
      expect(mockAppStatePut).not.toHaveBeenCalled();
      expect(mockAppStateDelete).not.toHaveBeenCalled();
    },
  );

  describe("getState", () => {
    it("returns state value when found", async () => {
      const value = { count: 42 };
      mockAppStateGet.mockResolvedValue(value);

      const event = { _params: { key: "counter" }, _headers: {} };
      const result = await getState(event);

      expect(result).toEqual(value);
    });

    it("returns null when state not found", async () => {
      mockAppStateGet.mockResolvedValue(null);

      const event = { _params: { key: "missing" }, _headers: {} };
      const result = await getState(event);

      expect(result).toBeNull();
    });

    it("scopes ambient navigation reads to the requesting browser tab", async () => {
      mockAppStateGet.mockResolvedValue({ view: "detail" });

      await getState({
        _params: { key: "navigation" },
        _headers: { "x-agent-native-browser-tab": "tab-a" },
      });

      expect(mockAppStateGet).toHaveBeenCalledWith(
        USER_SESSION,
        "navigation:tab-a",
      );
    });

    it("scopes pending selection context to the requesting browser tab", async () => {
      mockAppStateGet.mockResolvedValue({ text: "selected text" });

      await getState({
        _params: { key: "pending-selection-context" },
        _headers: { "x-agent-native-browser-tab": "tab-a" },
      });

      expect(mockAppStateGet).toHaveBeenCalledWith(
        USER_SESSION,
        "pending-selection-context:tab-a",
      );
    });

    it("rejects unauthenticated requests instead of sharing local state", async () => {
      vi.mocked(getSession).mockResolvedValue(null as any);
      mockAppStateGet.mockResolvedValue({ leaked: true });

      const event = { _params: { key: "navigation" }, _headers: {} };
      await expect(getState(event)).rejects.toMatchObject({
        statusCode: 401,
      });

      expect(mockAppStateGet).not.toHaveBeenCalled();
    });

    it("scopes an unauthenticated request to the app's anonymous owner", async () => {
      vi.mocked(getSession).mockResolvedValue(null as any);
      mockAppStateGet.mockResolvedValue({ path: "/chat" });

      const event = {
        _params: { key: "navigation" },
        _headers: {},
        context: {
          [APP_STATE_ANONYMOUS_OWNER_CONTEXT_KEY]: () => "anon-1@example.com",
        },
      };
      await expect(getState(event)).resolves.toEqual({ path: "/chat" });

      expect(mockAppStateGet).toHaveBeenCalledWith(
        scopeAppStateSessionId("anon-1@example.com", null),
        "navigation",
      );
    });

    it("prefers the session over the anonymous owner", async () => {
      mockAppStateGet.mockResolvedValue(null);
      const anonymousOwner = vi.fn(() => "anon-1@example.com");

      const event = {
        _params: { key: "navigation" },
        _headers: {},
        context: { [APP_STATE_ANONYMOUS_OWNER_CONTEXT_KEY]: anonymousOwner },
      };
      await getState(event);

      expect(mockAppStateGet).toHaveBeenCalledWith(USER_SESSION, "navigation");
      expect(anonymousOwner).not.toHaveBeenCalled();
    });

    it("still rejects when the anonymous owner resolves to nothing", async () => {
      vi.mocked(getSession).mockResolvedValue(null as any);

      const event = {
        _params: { key: "navigation" },
        _headers: {},
        context: { [APP_STATE_ANONYMOUS_OWNER_CONTEXT_KEY]: () => null },
      };
      await expect(getState(event)).rejects.toMatchObject({
        statusCode: 401,
      });
      expect(mockAppStateGet).not.toHaveBeenCalled();
    });

    it("refuses unavailable storage scope before accessing a personal session", async () => {
      mockHasOrgScopeResolutionUnavailable.mockReturnValue(true);
      await expect(
        getState({ _params: { key: "navigation" }, _headers: {} }),
      ).rejects.toMatchObject({ statusCode: 503 });
      expect(mockAppStateGet).not.toHaveBeenCalled();
    });

    it("fails closed instead of downgrading to personal scope when org scope is forbidden", async () => {
      mockHasForbiddenOrgScope.mockReturnValue(true);

      await expect(
        getState({ _params: { key: "navigation" }, _headers: {} }),
      ).rejects.toMatchObject({ statusCode: 403 });
      expect(mockAppStateGet).not.toHaveBeenCalled();
    });
  });

  describe("compareAndSetState", () => {
    it("atomically replaces only the expected state", async () => {
      mockAppStateCompareAndSet.mockResolvedValue(true);
      const expected = { requestId: "request-a", status: "pending" };
      const next = { requestId: "request-a", status: "success" };

      await expect(
        compareAndSetState({
          _params: { key: "flush-request-doc-1" },
          _headers: { "x-request-source": "user" },
          _body: { expected, next },
        }),
      ).resolves.toEqual({ changed: true });
      expect(mockAppStateCompareAndSet).toHaveBeenCalledWith(
        USER_SESSION,
        "flush-request-doc-1",
        expected,
        next,
        { requestSource: "user" },
      );
    });
  });

  describe("getStateMany", () => {
    it("returns every requested key in a single store read", async () => {
      mockAppStateGetManyEntries.mockResolvedValue([
        { key: "navigation", value: { view: "detail" } },
        { key: "selection:tab-1", value: { ids: ["a"] } },
      ]);

      const event = { _query: { keys: "navigation,selection:tab-1" } };
      const result = await getStateMany(event);

      expect(mockAppStateGetManyEntries).toHaveBeenCalledTimes(1);
      expect(mockAppStateGetManyEntries).toHaveBeenCalledWith(USER_SESSION, [
        "navigation",
        "selection:tab-1",
      ]);
      expect(result).toEqual({
        values: {
          navigation: { view: "detail" },
          "selection:tab-1": { ids: ["a"] },
        },
        missing: [],
      });
    });

    it("reports absent keys as missing, not as empty values", async () => {
      mockAppStateGetManyEntries.mockResolvedValue([
        { key: "stored-null", value: null },
        { key: "stored-empty", value: {} },
      ]);

      const event = {
        _query: { keys: "stored-null,stored-empty,never-written" },
      };
      const result = await getStateMany(event);

      expect(result).toEqual({
        values: { "stored-null": null, "stored-empty": {} },
        missing: ["never-written"],
      });
      expect("never-written" in (result as any).values).toBe(false);
      expect((result as any).values["stored-null"]).toBeNull();
      expect((result as any).missing).not.toContain("stored-null");
    });

    it("scopes ambient keys and returns them under their requested names", async () => {
      mockAppStateGetManyEntries.mockResolvedValue([
        { key: "navigation:tab-a", value: { view: "detail" } },
        { key: "selection:tab-a", value: { ids: ["a"] } },
      ]);

      const result = await getStateMany({
        _query: { keys: "navigation,selection:tab-a" },
        _headers: { "x-agent-native-browser-tab": "tab-a" },
      });

      expect(mockAppStateGetManyEntries).toHaveBeenCalledWith(USER_SESSION, [
        "navigation:tab-a",
        "selection:tab-a",
      ]);
      expect(result).toEqual({
        values: {
          navigation: { view: "detail" },
          "selection:tab-a": { ids: ["a"] },
        },
        missing: [],
      });
    });

    it("scopes the read to the caller and rejects unauthenticated requests", async () => {
      vi.mocked(getSession).mockResolvedValue({
        email: "other@example.com",
      } as any);
      mockAppStateGetManyEntries.mockResolvedValue([]);
      await getStateMany({ _query: { keys: "navigation" } });
      expect(mockAppStateGetManyEntries).toHaveBeenCalledWith(
        scopeAppStateSessionId("other@example.com", null),
        ["navigation"],
      );

      vi.mocked(getSession).mockResolvedValue(null as any);
      mockAppStateGetManyEntries.mockClear();
      await expect(
        getStateMany({ _query: { keys: "navigation" } }),
      ).rejects.toMatchObject({ statusCode: 401 });
      expect(mockAppStateGetManyEntries).not.toHaveBeenCalled();
    });

    it("sanitizes and de-duplicates keys the same way the single-key route does", async () => {
      mockAppStateGetManyEntries.mockResolvedValue([]);

      await getStateMany({
        _query: { keys: "test!@#$,navigation,navigation" },
      });

      expect(mockAppStateGetManyEntries).toHaveBeenCalledWith(USER_SESSION, [
        "test",
        "navigation",
      ]);
    });

    it("rejects an empty or oversized key list", async () => {
      await expect(getStateMany({ _query: {} })).rejects.toMatchObject({
        statusCode: 400,
      });
      const tooMany = Array.from(
        { length: MAX_APP_STATE_BATCH_KEYS + 1 },
        (_, i) => `k${i}`,
      ).join(",");
      await expect(
        getStateMany({ _query: { keys: tooMany } }),
      ).rejects.toMatchObject({ statusCode: 400 });
      expect(mockAppStateGetManyEntries).not.toHaveBeenCalled();
    });

    it("leaves the single-key route untouched", async () => {
      mockAppStateGet.mockResolvedValue({ view: "detail" });

      const result = await getState({
        _params: { key: "navigation" },
        _headers: {},
      });

      expect(result).toEqual({ view: "detail" });
      expect(mockAppStateGetManyEntries).not.toHaveBeenCalled();
    });
  });

  describe("putStateMany", () => {
    it("applies each write as its own route would, scoped to the tab", async () => {
      mockAppStatePut.mockResolvedValue(undefined);
      mockAppStateDelete.mockResolvedValue(undefined);

      const result = await putStateMany({
        _headers: { "x-agent-native-browser-tab": "tab-a" },
        _body: {
          writes: [
            {
              key: "navigation",
              value: { view: "editor" },
              requestSource: "content-editor",
            },
            { key: "content-history:doc!1", delete: true },
          ],
        },
      });

      expect(mockAppStatePut).toHaveBeenCalledWith(
        USER_SESSION,
        "navigation:tab-a",
        { view: "editor" },
        { requestSource: "content-editor" },
      );
      expect(mockAppStateDelete).toHaveBeenCalledWith(
        USER_SESSION,
        "content-history:doc1",
        { requestSource: undefined },
      );
      expect(result).toEqual({
        results: [
          { ok: true, value: { view: "editor" } },
          { ok: true, value: { ok: true } },
        ],
      });
    });

    it("passes each write's number in the page's order", async () => {
      mockAppStatePut.mockResolvedValue(undefined);
      mockAppStateDelete.mockResolvedValue(true);

      const result = await putStateMany({
        _headers: { "x-agent-native-app-state-writer": "page-1" },
        _body: {
          writes: [
            { key: "draft", value: { text: "ab" }, seq: 4 },
            { key: "old", delete: true, seq: 5 },
            { key: "other", value: { v: 1 }, seq: "6" },
          ],
        },
      });

      expect(mockAppStatePut).toHaveBeenCalledWith(
        USER_SESSION,
        "draft",
        { text: "ab" },
        { order: { writer: "page-1", seq: 4 } },
      );
      expect(mockAppStateDelete).toHaveBeenCalledWith(USER_SESSION, "old", {
        order: { writer: "page-1", seq: 5 },
      });
      // A batch item numbers its write with a JSON number, not a string.
      expect(mockAppStatePut).toHaveBeenCalledTimes(1);
      expect(result.results[2]).toMatchObject({ ok: false, status: 400 });
    });

    it("answers a failing write on its own without failing the others", async () => {
      mockAppStatePut
        .mockRejectedValueOnce(
          Object.assign(new Error("Too large"), { statusCode: 413 }),
        )
        .mockResolvedValueOnce(undefined);

      const result = await putStateMany({
        _headers: {},
        _body: {
          writes: [
            { key: "big", value: "x" },
            { key: "small", value: null },
          ],
        },
      });

      expect(result).toEqual({
        results: [
          { ok: false, status: 413, error: "Too large" },
          { ok: true, value: null },
        ],
      });
    });

    it("rejects a malformed or oversized batch before writing anything", async () => {
      for (const body of [
        {},
        { writes: [] },
        { writes: [{ key: "a" }] },
        { writes: [{ value: 1 }] },
        {
          writes: Array.from(
            { length: MAX_APP_STATE_BATCH_WRITES + 1 },
            (_, i) => ({ key: `k${i}`, value: i }),
          ),
        },
      ]) {
        await expect(
          putStateMany({ _headers: {}, _body: body }),
        ).rejects.toMatchObject({ statusCode: 400 });
      }
      expect(mockAppStatePut).not.toHaveBeenCalled();
    });

    it("deletes only for delete: true and rejects entries that mix a value with delete", async () => {
      for (const write of [
        { key: "navigation", value: { view: "editor" }, delete: false },
        { key: "navigation", value: { view: "editor" }, delete: true },
        { key: "navigation", delete: false },
        { key: "navigation", delete: null },
      ]) {
        await expect(
          putStateMany({
            _headers: { "x-agent-native-browser-tab": "tab-a" },
            _body: { writes: [write] },
          }),
        ).rejects.toMatchObject({ statusCode: 400 });
      }
      expect(mockAppStateDelete).not.toHaveBeenCalled();
      expect(mockAppStatePut).not.toHaveBeenCalled();
    });

    it("marks its answers so the client can tell the route ran", async () => {
      mockAppStatePut.mockResolvedValue(undefined);
      delete lastHeaders["x-agent-native-app-state-batch"];

      await putStateMany({
        _headers: {},
        _body: { writes: [{ key: "a", value: 1 }] },
      });

      expect(lastHeaders["x-agent-native-app-state-batch"]).toBe("1");
    });

    it("requires a session like the single-key route", async () => {
      vi.mocked(getSession).mockResolvedValue(null as any);

      await expect(
        putStateMany({
          _headers: {},
          _body: { writes: [{ key: "a", value: 1 }] },
        }),
      ).rejects.toMatchObject({ statusCode: 401 });
      expect(mockAppStatePut).not.toHaveBeenCalled();
    });
  });

  describe("putState", () => {
    it("saves and returns the body", async () => {
      mockAppStatePut.mockResolvedValue(undefined);
      const body = { name: "Alice" };

      const event = {
        _params: { key: "user" },
        _body: body,
        _headers: {},
      };
      const result = await putState(event);

      expect(mockAppStatePut).toHaveBeenCalledWith(USER_SESSION, "user", body, {
        requestSource: undefined,
      });
      expect(result).toEqual(body);
    });

    it("files a tab's use under this app and the tab that sent it", async () => {
      resetAppConfigForTests();
      defineAppConfig({ app: { id: "design" } });
      mockAppStatePut.mockResolvedValue(undefined);
      try {
        await putState({
          _params: { key: "browser-tab-used" },
          _body: { usedAt: 1 },
          _headers: { "x-agent-native-browser-tab": "tab-a" },
        });
        await putStateMany({
          _body: {
            writes: [{ key: "browser-tab-used", value: { usedAt: 2 } }],
          },
          _headers: { "x-agent-native-browser-tab": "tab-b" },
        });
        await deleteState({
          _params: { key: "browser-tab-used" },
          _headers: { "x-agent-native-browser-tab": "tab-a" },
        });
      } finally {
        resetAppConfigForTests();
      }

      expect(mockAppStatePut.mock.calls.map((call) => call[1])).toEqual([
        "browser-tab-used:design:tab-a",
        "browser-tab-used:design:tab-b",
      ]);
      expect(mockAppStateDelete).toHaveBeenCalledWith(
        USER_SESSION,
        "browser-tab-used:design:tab-a",
        expect.anything(),
      );
    });

    it("passes x-request-source header", async () => {
      mockAppStatePut.mockResolvedValue(undefined);

      const event = {
        _params: { key: "test" },
        _body: { v: 1 },
        _headers: { "x-request-source": "tab-1" },
      };
      await putState(event);

      expect(mockAppStatePut).toHaveBeenCalledWith(
        USER_SESSION,
        "test",
        { v: 1 },
        { requestSource: "tab-1" },
      );
    });

    it("scopes ambient navigation writes to the requesting browser tab", async () => {
      mockAppStatePut.mockResolvedValue(undefined);

      await putState({
        _params: { key: "navigate" },
        _body: { view: "settings" },
        _headers: { "x-agent-native-browser-tab": "tab-a" },
      });

      expect(mockAppStatePut).toHaveBeenCalledWith(
        USER_SESSION,
        "navigate:tab-a",
        { view: "settings" },
        { requestSource: undefined },
      );
    });
  });

  describe("write order", () => {
    const orderHeaders = (seq: string, writer = "page-1") => ({
      "x-agent-native-app-state-writer": writer,
      "x-agent-native-app-state-seq": seq,
    });

    it("passes a write's number in the page's order to the store", async () => {
      mockAppStatePut.mockResolvedValue(undefined);
      mockAppStateDelete.mockResolvedValue(true);

      await putState({
        _params: { key: "draft" },
        _body: { text: "ab" },
        _headers: orderHeaders("12"),
      });
      await deleteState({
        _params: { key: "draft" },
        _headers: orderHeaders("13"),
      });

      expect(mockAppStatePut).toHaveBeenCalledWith(
        USER_SESSION,
        "draft",
        { text: "ab" },
        { order: { writer: "page-1", seq: 12 } },
      );
      expect(mockAppStateDelete).toHaveBeenCalledWith(USER_SESSION, "draft", {
        order: { writer: "page-1", seq: 13 },
      });
    });

    it("leaves a write without either header unordered", async () => {
      mockAppStatePut.mockResolvedValue(undefined);

      await putState({ _params: { key: "draft" }, _body: {}, _headers: {} });

      expect(mockAppStatePut.mock.calls[0]?.[3]).toEqual({
        requestSource: undefined,
        order: undefined,
      });
    });

    it("rejects a partial or malformed order instead of writing out of order", async () => {
      for (const headers of [
        { "x-agent-native-app-state-writer": "page-1" },
        { "x-agent-native-app-state-seq": "3" },
        orderHeaders("0"),
        orderHeaders("-1"),
        orderHeaders("1.5"),
        orderHeaders("99999999999999999"),
        orderHeaders("3", "page 1"),
        orderHeaders("3", "x".repeat(129)),
      ]) {
        await expect(
          putState({ _params: { key: "draft" }, _body: {}, _headers: headers }),
        ).rejects.toMatchObject({ statusCode: 400 });
        await expect(
          deleteState({ _params: { key: "draft" }, _headers: headers }),
        ).rejects.toMatchObject({ statusCode: 400 });
      }
      expect(mockAppStatePut).not.toHaveBeenCalled();
      expect(mockAppStateDelete).not.toHaveBeenCalled();
    });
  });

  describe("deleteState", () => {
    it("deletes state and returns ok", async () => {
      mockAppStateDelete.mockResolvedValue(true);

      const event = {
        _params: { key: "old" },
        _headers: {},
      };
      const result = await deleteState(event);

      expect(mockAppStateDelete).toHaveBeenCalledWith(USER_SESSION, "old", {
        requestSource: undefined,
      });
      expect(result).toEqual({ ok: true });
    });

    it("passes x-request-source header", async () => {
      mockAppStateDelete.mockResolvedValue(true);

      const event = {
        _params: { key: "old" },
        _headers: { "x-request-source": "tab-1" },
      };
      await deleteState(event);

      expect(mockAppStateDelete).toHaveBeenCalledWith(USER_SESSION, "old", {
        requestSource: "tab-1",
      });
    });
  });

  describe("compose draft handlers", () => {
    describe("listComposeDrafts", () => {
      it("lists all compose drafts", async () => {
        mockAppStateList.mockResolvedValue([
          { key: "compose-1", value: { id: "1", subject: "Hello" } },
          { key: "compose-2", value: { id: "2", subject: "World" } },
        ]);

        const event = {};
        const result = await listComposeDrafts(event);

        expect(mockAppStateList).toHaveBeenCalledWith(USER_SESSION, "compose-");
        expect(result).toEqual([
          { id: "1", subject: "Hello" },
          { id: "2", subject: "World" },
        ]);
      });
    });

    describe("saveComposeDraft", () => {
      const stored = { id: "draft-1", subject: "Hello", body: "Stored" };
      const next = { subject: "Hello", body: "Mine" };
      const event = (expectedRevision: string | null | undefined) => ({
        _params: { id: "draft-1" },
        _headers: { "x-request-source": "tab-1" },
        _body: { expectedRevision, next },
      });

      it("writes when the stored draft is still the one the writer read", async () => {
        mockAppStateGet.mockResolvedValue(stored);
        mockAppStateCompareAndSet.mockResolvedValue(true);

        const result = await saveComposeDraft(
          event(saveRevisionOf(stored)) as never,
        );

        const state = { ...next, id: "draft-1" };
        expect(mockAppStateCompareAndSet).toHaveBeenCalledWith(
          USER_SESSION,
          "compose-draft-1",
          stored,
          state,
          { requestSource: "tab-1" },
        );
        expect(result).toEqual({
          value: state,
          revision: saveRevisionOf(state),
        });
      });

      it("creates a draft only if nothing is stored there", async () => {
        mockAppStateGet.mockResolvedValue(null);
        mockAppStateCompareAndSet.mockResolvedValue(true);

        await saveComposeDraft(event(null) as never);

        expect(mockAppStateCompareAndSet.mock.calls[0][2]).toBeNull();
      });

      it("answers a stale write with the typed conflict and the current draft", async () => {
        mockAppStateGet.mockResolvedValue(stored);

        const result = await saveComposeDraft(event("rev_stale") as never);

        expect(lastStatus).toBe(409);
        expect(result).toMatchObject({
          errorCode: "save_conflict",
          details: {
            current: stored,
            currentRevision: saveRevisionOf(stored),
          },
        });
        expect(mockAppStateCompareAndSet).not.toHaveBeenCalled();
      });

      it("treats a draft deleted since the read as a conflict", async () => {
        mockAppStateGet.mockResolvedValue(null);

        const result = await saveComposeDraft(
          event(saveRevisionOf(stored)) as never,
        );

        expect(lastStatus).toBe(409);
        expect(result).toMatchObject({
          errorCode: "save_conflict",
          details: { current: null, currentRevision: null },
        });
      });

      it("applies a repeated save once, such as one sent as a tab closes", async () => {
        const state = { ...next, id: "draft-1" };
        mockAppStateGet.mockResolvedValue(state);

        const result = await saveComposeDraft(
          event(saveRevisionOf(stored)) as never,
        );

        expect(mockAppStateCompareAndSet).not.toHaveBeenCalled();
        expect(result).toEqual({
          value: state,
          revision: saveRevisionOf(state),
        });
      });

      it("rejects a body missing the revision or the draft's text", async () => {
        const noRevision = await saveComposeDraft(event(undefined) as never);
        expect(lastStatus).toBe(400);
        expect(noRevision).toMatchObject({ error: expect.any(String) });

        lastStatus = 200;
        await saveComposeDraft({
          _params: { id: "draft-1" },
          _body: { expectedRevision: null, next: { subject: "No body" } },
        } as never);
        expect(lastStatus).toBe(400);
      });
    });

    describe("getComposeDraft", () => {
      it("returns a single draft by id", async () => {
        const draft = { id: "draft-1", subject: "Test", body: "Content" };
        mockAppStateGet.mockResolvedValue(draft);

        const event = { _params: { id: "draft-1" } };
        const result = await getComposeDraft(event);

        expect(mockAppStateGet).toHaveBeenCalledWith(
          USER_SESSION,
          "compose-draft-1",
        );
        expect(result).toEqual(draft);
      });

      it("returns null when draft not found", async () => {
        mockAppStateGet.mockResolvedValue(null);

        const event = { _params: { id: "missing" } };
        const result = await getComposeDraft(event);

        expect(result).toBeNull();
      });
    });

    describe("putComposeDraft", () => {
      it("creates/updates a compose draft", async () => {
        mockAppStatePut.mockResolvedValue(undefined);

        const event = {
          _params: { id: "d1" },
          _body: { subject: "Hi", body: "Hello there" },
          _headers: {},
        };
        const result = await putComposeDraft(event);

        expect(mockAppStatePut).toHaveBeenCalledWith(
          USER_SESSION,
          "compose-d1",
          { subject: "Hi", body: "Hello there", id: "d1" },
          { requestSource: undefined },
        );
        expect(result).toEqual({
          subject: "Hi",
          body: "Hello there",
          id: "d1",
        });
      });

      it("returns 400 when subject is missing", async () => {
        const event = {
          _params: { id: "d1" },
          _body: { body: "content" },
          _headers: {},
        };
        const result = await putComposeDraft(event);

        expect(lastStatus).toBe(400);
        expect(result).toEqual({
          error: "subject and body are required strings",
        });
      });

      it("returns 400 when body is missing", async () => {
        const event = {
          _params: { id: "d1" },
          _body: { subject: "test" },
          _headers: {},
        };
        const result = await putComposeDraft(event);

        expect(lastStatus).toBe(400);
      });

      it("returns 400 when subject is not a string", async () => {
        const event = {
          _params: { id: "d1" },
          _body: { subject: 123, body: "text" },
          _headers: {},
        };
        const result = await putComposeDraft(event);

        expect(lastStatus).toBe(400);
      });
    });

    describe("deleteComposeDraft", () => {
      it("deletes a single draft", async () => {
        mockAppStateDelete.mockResolvedValue(true);

        const event = {
          _params: { id: "d1" },
          _headers: {},
        };
        const result = await deleteComposeDraft(event);

        expect(mockAppStateDelete).toHaveBeenCalledWith(
          USER_SESSION,
          "compose-d1",
          {
            requestSource: undefined,
          },
        );
        expect(result).toEqual({ ok: true });
      });
    });

    describe("deleteAllComposeDrafts", () => {
      it("deletes all compose drafts by prefix", async () => {
        mockAppStateDeleteByPrefix.mockResolvedValue(3);

        const event = { _headers: {} };
        const result = await deleteAllComposeDrafts(event);

        expect(mockAppStateDeleteByPrefix).toHaveBeenCalledWith(
          USER_SESSION,
          "compose-",
          { requestSource: undefined },
        );
        expect(result).toEqual({ ok: true });
      });
    });
  });

  describe("organization scoping", () => {
    const sessionIn = (orgId: string | null) =>
      scopeAppStateSessionId("user@example.com", orgId);

    async function inOrgs(
      run: () => Promise<unknown>,
      orgIds: Array<string | null> = ["org-a", "org-b"],
    ) {
      for (const orgId of orgIds) {
        mockGetOrgContext.mockResolvedValue({ orgId });
        await run();
      }
    }

    beforeEach(() => {
      mockAppStateGet.mockResolvedValue(null);
      mockAppStateGetManyEntries.mockResolvedValue([]);
      mockAppStatePut.mockResolvedValue(undefined);
      mockAppStateDelete.mockResolvedValue(true);
      mockAppStateCompareAndSet.mockResolvedValue(true);
      mockAppStateList.mockResolvedValue([]);
    });

    it("reads the same key from a different session in each org and in personal scope", async () => {
      await inOrgs(
        () => getState({ _params: { key: "settings-view" }, _headers: {} }),
        ["org-a", "org-b", null],
      );
      expect(mockAppStateGet.mock.calls.map((call) => call[0])).toEqual([
        sessionIn("org-a"),
        sessionIn("org-b"),
        sessionIn(null),
      ]);
      expect(new Set(mockAppStateGet.mock.calls.map((c) => c[0])).size).toBe(3);
      expect(mockAppStateGet.mock.calls.map((call) => call[0])).not.toContain(
        "user@example.com",
      );
    });

    it("scopes batch reads and batch writes by org", async () => {
      await inOrgs(() =>
        getStateMany({ _query: { keys: "navigation" }, _headers: {} }),
      );
      expect(
        mockAppStateGetManyEntries.mock.calls.map((call) => call[0]),
      ).toEqual([sessionIn("org-a"), sessionIn("org-b")]);

      await inOrgs(() =>
        putStateMany({
          _headers: {},
          _body: {
            writes: [
              { key: "a", value: { n: 1 } },
              { key: "b", delete: true },
            ],
          },
        }),
      );
      expect(mockAppStatePut.mock.calls.map((call) => call[0])).toEqual([
        sessionIn("org-a"),
        sessionIn("org-b"),
      ]);
      expect(mockAppStateDelete.mock.calls.map((call) => call[0])).toEqual([
        sessionIn("org-a"),
        sessionIn("org-b"),
      ]);
    });

    it("scopes single writes, compare-and-set, deletes and compose drafts by org", async () => {
      await inOrgs(() =>
        putState({ _params: { key: "k" }, _headers: {}, _body: { v: 1 } }),
      );
      await inOrgs(() =>
        compareAndSetState({
          _params: { key: "k" },
          _headers: {},
          _body: { expected: null, next: { v: 1 } },
        }),
      );
      await inOrgs(() => deleteState({ _params: { key: "k" }, _headers: {} }));
      await inOrgs(() => listComposeDrafts({ _headers: {} }));

      const expectedSessions = [sessionIn("org-a"), sessionIn("org-b")];
      expect(mockAppStatePut.mock.calls.map((call) => call[0])).toEqual(
        expectedSessions,
      );
      expect(
        mockAppStateCompareAndSet.mock.calls.map((call) => call[0]),
      ).toEqual(expectedSessions);
      expect(mockAppStateDelete.mock.calls.map((call) => call[0])).toEqual(
        expectedSessions,
      );
      expect(mockAppStateList.mock.calls.map((call) => call[0])).toEqual(
        expectedSessions,
      );
    });

    it("files a tab's last use under the active org's session", async () => {
      await inOrgs(() =>
        putState({
          _params: { key: "browser-tab-used" },
          _headers: { "x-agent-native-browser-tab": "tab-a" },
          _body: { usedAt: 1 },
        }),
      );
      expect(mockAppStatePut.mock.calls.map((call) => call[0])).toEqual([
        sessionIn("org-a"),
        sessionIn("org-b"),
      ]);
    });

    it("fails closed when org resolution is unavailable", async () => {
      mockHasOrgScopeResolutionUnavailable.mockReturnValue(true);
      await expect(
        getState({ _params: { key: "navigation" }, _headers: {} }),
      ).rejects.toMatchObject({ statusCode: 503 });
      expect(mockAppStateGet).not.toHaveBeenCalled();
    });
  });
});
