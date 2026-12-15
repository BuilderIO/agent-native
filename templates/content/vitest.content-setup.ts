import { afterEach, beforeEach, expect, vi } from "vitest";

const defaultFetch = globalThis.fetch;
let browserFetchStubbed = false;
let fetchBeforeTest: typeof fetch;
let unexpectedRequests: string[] = [];

const json =
  (value: unknown, status = 200) =>
  () =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "content-type": "application/json" },
    });

const expectedResponses: Record<string, () => Response> = {
  "/_agent-native/auth/session": () => new Response(null, { status: 401 }),
  "/_agent-native/file-upload/status": json({ configured: false }),
  "/_agent-native/application-state": json({ values: {}, missing: [] }),
  "/_agent-native/actions/list-content-spaces": json({
    sourceMode: "database",
    catalogDatabaseId: "",
    catalogDocumentId: "",
    favoritesDatabaseId: null,
    favoritesDocumentId: null,
    needsReconciliation: false,
    reconciliationKey: "",
    spaces: [],
  }),
  "/_agent-native/org/me": json({ error: "Not authenticated" }, 401),
  "/_agent-native/actions/manage-agent-engine": json({
    engines: [],
    current: {},
  }),
  "/_agent-native/env-status": json([]),
  "/_agent-native/builder/status": json({ configured: false }),
  "/_agent-native/agent-engine/status": json({ configured: false }),
};

beforeEach(() => {
  unexpectedRequests = [];
  fetchBeforeTest = globalThis.fetch;
  browserFetchStubbed = typeof window !== "undefined";
  if (!browserFetchStubbed || fetchBeforeTest !== defaultFetch) return;

  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const inputUrl =
        typeof input === "string"
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      const url = new URL(inputUrl, window.location.href);
      if (Object.hasOwn(expectedResponses, url.pathname)) {
        return expectedResponses[url.pathname]!();
      }

      unexpectedRequests.push(url.href);
      return json({ error: "Unexpected test request" }, 500)();
    }),
  );
});

afterEach(() => {
  const requests = unexpectedRequests;
  unexpectedRequests = [];
  if (browserFetchStubbed && globalThis.fetch !== fetchBeforeTest) {
    vi.stubGlobal("fetch", fetchBeforeTest);
  }
  browserFetchStubbed = false;
  expect(requests).toEqual([]);
});
