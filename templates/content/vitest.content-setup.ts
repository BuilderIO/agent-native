import { agentEngineStatusUrlForChatApi } from "@agent-native/core/client/agent-engine-readiness";
import { afterEach, beforeEach, expect, vi } from "vitest";

const defaultFetch = globalThis.fetch;
const browserFetchStubbed = typeof window !== "undefined";
let fetchBeforeTest: typeof fetch;
let unexpectedRequests: string[] = [];

const json =
  (value: unknown, status = 200) =>
  () =>
    new Response(JSON.stringify(value), {
      status,
      headers: { "content-type": "application/json" },
    });

const expectedResponses: Partial<Record<string, () => Response>> = {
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
  [agentEngineStatusUrlForChatApi()]: json({ configured: false }),
  "/_agent-native/connection-status/builder": json({ connected: false }),
  "/_agent-native/actions/get-comment-image-storage": json({
    configured: false,
  }),
  "/_agent-native/actions/list-review-comments": json({
    comments: [],
    discussion: {
      reactions: {},
      threadPreferences: {},
      canReact: true,
      canSetThreadPreferences: true,
    },
    reviewStatus: null,
    summary: { openCount: 0, agentQueueCount: 0 },
  }),
  "/_agent-native/actions/list-backlinks": json({
    pages: [],
    count: 0,
    more: false,
  }),
  "/_agent-native/actions/get-document-activity": json({
    updatedAt: "2026-01-01T00:00:00.000Z",
    updatedBy: null,
    updatedByName: null,
  }),
  "/_agent-native/actions/get-content-trash-retention": json({
    retentionDays: 30,
    startedAt: null,
    deletionsBeginAt: null,
  }),
  "/_agent-native/actions/list-content-trash-filter-options": json({
    people: [],
    locations: [],
    peopleComplete: true,
    locationsComplete: true,
  }),
  "/_agent-native/actions/list-content-trash-purge-spaces": json({
    spaces: [],
  }),
};

const guardFetch = vi.fn(
  async (input: RequestInfo | URL, init?: RequestInit) => {
    const inputUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const url = new URL(inputUrl, window.location.href);
    const method = (
      init?.method ??
      (typeof input === "object" && "method" in input ? input.method : "GET")
    ).toUpperCase();
    if (url.origin === window.location.origin && method === "GET") {
      const respond = expectedResponses[url.pathname];
      if (respond) return respond();
      if (
        /^\/_agent-native\/(?:avatar\/[^/]+|collab\/[^/]+\/state)$/.test(
          url.pathname,
        )
      )
        return new Response(null, { status: 404 });
    }

    unexpectedRequests.push(method + " " + url.pathname);
    return json({ error: "Unexpected test request" }, 500)();
  },
);

if (browserFetchStubbed) globalThis.fetch = guardFetch;

beforeEach(() => {
  unexpectedRequests = [];
  fetchBeforeTest = globalThis.fetch;
  if (browserFetchStubbed && fetchBeforeTest === defaultFetch) {
    globalThis.fetch = guardFetch;
    fetchBeforeTest = guardFetch;
  }
});

afterEach(() => {
  const requests = unexpectedRequests;
  unexpectedRequests = [];
  globalThis.fetch = fetchBeforeTest;
  expect(requests).toEqual([]);
});
