// @vitest-environment happy-dom

import { afterAll, beforeAll, describe, expect, test, vi } from "vitest";

test("uses the Content test response for expected browser requests", async () => {
  const response = await fetch("/_agent-native/auth/session");

  expect(response.status).toBe(401);
});

describe("suite-level fetch mocks", () => {
  const originalFetch = globalThis.fetch;
  const fetchMock = vi.fn(async () => new Response(null, { status: 202 }));

  beforeAll(() => {
    vi.stubGlobal("fetch", fetchMock);
  });

  afterAll(() => {
    vi.stubGlobal("fetch", originalFetch);
  });

  test("remain active for each test", async () => {
    const response = await fetch("/_agent-native/auth/session");

    expect(response.status).toBe(202);
    expect(fetchMock).toHaveBeenCalledOnce();
  });
});
