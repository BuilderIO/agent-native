// @vitest-environment happy-dom

import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

test("uses the Content test response for expected browser requests", async () => {
  const response = await fetch("/_agent-native/auth/session");

  expect(response.status).toBe(401);
});

describe("suite-level fetch mocks", () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = vi.fn((input: RequestInfo | URL) => originalFetch(input));

  beforeAll(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterAll(() => {
    vi.stubGlobal("fetch", originalFetch);
  });

  test("can delegate to the Content test response", async () => {
    const response = await fetch("/_agent-native/auth/session");

    expect(response.status).toBe(401);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});

test("returns empty review data and missing collaboration snapshots for fixture reads", async () => {
  const response = await fetch(
    "/_agent-native/actions/list-review-comments?documentId=fixture",
  );
  expect(await response.json()).toMatchObject({
    comments: [],
    summary: { openCount: 0 },
  });
  const state = await fetch("/_agent-native/collab/fixture/state");
  expect(state.status).toBe(404);
});
