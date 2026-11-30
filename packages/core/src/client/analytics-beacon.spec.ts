import { afterEach, describe, expect, it, vi } from "vitest";

const ENDPOINT = "https://analytics.example.test/api/analytics/track";

async function freshBeacon() {
  vi.resetModules();
  return (await import("./analytics-beacon.js")).postAnalyticsBeacon;
}

function installBrowser({ keepalive = true } = {}) {
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response(null, { status: 202 })),
  );
  const sendBeacon = vi.fn(() => true);
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("navigator", { sendBeacon });
  if (!keepalive) vi.stubGlobal("Request", class Request {});
  return { fetchMock, sendBeacon };
}

function sentInit(fetchMock: ReturnType<typeof installBrowser>["fetchMock"]) {
  return fetchMock.mock.calls.map(([, init]) => init ?? {});
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("postAnalyticsBeacon", () => {
  it("sends a cookieless keepalive fetch instead of a beacon", async () => {
    const { fetchMock, sendBeacon } = installBrowser();
    const postAnalyticsBeacon = await freshBeacon();

    postAnalyticsBeacon(ENDPOINT, '{"event":"pageview"}');

    expect(fetchMock).toHaveBeenCalledWith(ENDPOINT, {
      method: "POST",
      body: '{"event":"pageview"}',
      keepalive: true,
      credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
    });
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("falls back to sendBeacon where fetch has no keepalive", async () => {
    const { fetchMock, sendBeacon } = installBrowser({ keepalive: false });
    const postAnalyticsBeacon = await freshBeacon();

    postAnalyticsBeacon(ENDPOINT, '{"event":"pageview"}');

    expect(sendBeacon).toHaveBeenCalledWith(ENDPOINT, '{"event":"pageview"}');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to sendBeacon where fetch is missing", async () => {
    const { sendBeacon } = installBrowser();
    vi.stubGlobal("fetch", undefined);
    const postAnalyticsBeacon = await freshBeacon();

    postAnalyticsBeacon(ENDPOINT, '{"event":"pageview"}');

    expect(sendBeacon).toHaveBeenCalledWith(ENDPOINT, '{"event":"pageview"}');
  });

  it("sends a cookieless fetch when the beacon is refused", async () => {
    const { fetchMock, sendBeacon } = installBrowser({ keepalive: false });
    sendBeacon.mockReturnValue(false);
    const postAnalyticsBeacon = await freshBeacon();

    postAnalyticsBeacon(ENDPOINT, '{"event":"pageview"}');

    expect(sentInit(fetchMock)).toEqual([
      expect.objectContaining({ credentials: "omit" }),
    ]);
  });

  it("keeps in-flight keepalive bodies under the 64 KiB page budget", async () => {
    const { fetchMock } = installBrowser();
    const pending: Array<() => void> = [];
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          pending.push(() => resolve(new Response(null, { status: 202 })));
        }),
    );
    const postAnalyticsBeacon = await freshBeacon();
    const body = "x".repeat(25 * 1024);

    postAnalyticsBeacon(ENDPOINT, body);
    postAnalyticsBeacon(ENDPOINT, body);
    postAnalyticsBeacon(ENDPOINT, body);

    expect(sentInit(fetchMock).map((init) => init.keepalive)).toEqual([
      true,
      true,
      false,
    ]);
    expect(
      sentInit(fetchMock).every((init) => init.credentials === "omit"),
    ).toBe(true);

    pending.shift()?.();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    postAnalyticsBeacon(ENDPOINT, body);

    expect(sentInit(fetchMock).at(-1)?.keepalive).toBe(true);
  });

  it("never sends one payload over the budget as keepalive", async () => {
    const { fetchMock } = installBrowser();
    const postAnalyticsBeacon = await freshBeacon();

    postAnalyticsBeacon(ENDPOINT, "x".repeat(61 * 1024));

    expect(sentInit(fetchMock)).toEqual([
      expect.objectContaining({ keepalive: false, credentials: "omit" }),
    ]);
  });
});
