import type { PersistedClient } from "@tanstack/query-persist-client-core";
import { QueryClient, dehydrate } from "@tanstack/react-query";
import { expect, it } from "vitest";

import {
  actionQueryCacheScope,
  bindActionQueryCache,
  clearActionQueryCache,
  setActionQueryCacheStorage,
} from "./action-query-cache.js";
import { cacheBuster } from "./action-query-cache.test-fixtures.js";

const USER = { email: "a@example.test", userId: "user-a", orgId: "org-a" };
const OTHER_USER = { ...USER, userId: "user-b" };
const OTHER_ORG = { ...USER, orgId: "org-b" };
const QUERY_KEY = ["action", "get-view-state", {}] as const;

function persistedRecord(data: unknown): PersistedClient {
  const source = new QueryClient();
  source.setQueryData(QUERY_KEY, data, { updatedAt: Date.now() - 100 });
  return {
    timestamp: Date.now(),
    buster: cacheBuster(),
    clientState: dehydrate(source),
  };
}

function configureStorage(initial: Map<string, PersistedClient>) {
  const records = new Map(initial);
  setActionQueryCacheStorage({
    get: async (key) => records.get(key),
    set: async (key, value) => {
      records.set(key, value);
    },
    del: async (key) => {
      records.delete(key);
    },
    keys: async () => [...records.keys()],
    clear: async () => records.clear(),
  });
  return records;
}

it.each([
  ["the same build", "build-1"],
  ["its own build", "build-2"],
])(
  "keeps a sibling app's results apart when it has %s",
  async (_label, secondBuild) => {
    const mail = actionQueryCacheScope(USER, "build-1", "mail-2");
    const content = actionQueryCacheScope(USER, secondBuild, "content-2");
    const records = configureStorage(
      new Map([[mail, persistedRecord({ view: "inbox" })]]),
    );
    const client = new QueryClient();

    try {
      await bindActionQueryCache(client, content);

      expect(client.getQueryData(QUERY_KEY)).toBeUndefined();
      expect([...records.keys()]).toContain(mail);
    } finally {
      await clearActionQueryCache(client);
      setActionQueryCacheStorage(undefined);
    }
  },
);

it("still deletes stale builds, other principals, and records with no app", async () => {
  const own = actionQueryCacheScope(USER, "build-2", "mail-2");
  const sibling = actionQueryCacheScope(USER, "build-9", "content-2");
  const stale = [
    actionQueryCacheScope(USER, "build-1", "mail-2"),
    actionQueryCacheScope(OTHER_USER, "build-2", "content-2"),
    actionQueryCacheScope(OTHER_ORG, "build-2", "content-2"),
    JSON.stringify([USER.userId, USER.orgId, "build-2"]),
  ];
  const records = configureStorage(
    new Map(
      [own, sibling, ...stale].map((key) => [key, persistedRecord({ key })]),
    ),
  );
  const client = new QueryClient();

  try {
    await bindActionQueryCache(client, own);

    expect([...records.keys()].sort()).toEqual([own, sibling].sort());
  } finally {
    await clearActionQueryCache(client);
    setActionQueryCacheStorage(undefined);
  }
});

it("clears every app's results on sign-out", async () => {
  const records = configureStorage(
    new Map(
      ["mail-2", "content-2"].map((app) => [
        actionQueryCacheScope(USER, "build-1", app),
        persistedRecord({ app }),
      ]),
    ),
  );

  try {
    await clearActionQueryCache(new QueryClient());

    expect(records.size).toBe(0);
  } finally {
    setActionQueryCacheStorage(undefined);
  }
});
