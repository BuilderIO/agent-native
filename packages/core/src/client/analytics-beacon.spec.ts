import { afterEach, describe, expect, it, vi } from "vitest";

const ENDPOINT = "https://analytics.example.test/api/analytics/track";
const BODY = '{"event":"pageview"}';

async function freshModules() {
  vi.resetModules();
  const [{ postAnalyticsBeacon }, budget] = await Promise.all([
    import("./analytics-beacon.js"),
    import("./keepalive-budget.js"),
  ]);
  return { postAnalyticsBeacon, budget };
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
    const { postAnalyticsBeacon } = await freshModules();

    postAnalyticsBeacon(ENDPOINT, BODY);

    expect(fetchMock).toHaveBeenCalledWith(ENDPOINT, {
      method: "POST",
      body: BODY,
      keepalive: true,
      credentials: "omit",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
    });
    expect(sendBeacon).not.toHaveBeenCalled();
  });

  it("falls back to sendBeacon where fetch has no keepalive", async () => {
    const { fetchMock, sendBeacon } = installBrowser({ keepalive: false });
    const { postAnalyticsBeacon } = await freshModules();

    postAnalyticsBeacon(ENDPOINT, BODY);

    expect(sendBeacon).toHaveBeenCalledWith(ENDPOINT, BODY);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back to sendBeacon where fetch is missing", async () => {
    const { sendBeacon } = installBrowser();
    vi.stubGlobal("fetch", undefined);
    const { postAnalyticsBeacon } = await freshModules();

    postAnalyticsBeacon(ENDPOINT, BODY);

    expect(sendBeacon).toHaveBeenCalledWith(ENDPOINT, BODY);
  });

  it("sends a cookieless fetch when the beacon is refused or missing", async () => {
    const { fetchMock, sendBeacon } = installBrowser({ keepalive: false });
    sendBeacon.mockReturnValue(false);
    const { postAnalyticsBeacon } = await freshModules();

    postAnalyticsBeacon(ENDPOINT, BODY);
    vi.stubGlobal("navigator", {});
    postAnalyticsBeacon(ENDPOINT, BODY);

    expect(sentInit(fetchMock)).toEqual([
      expect.objectContaining({ keepalive: false, credentials: "omit" }),
      expect.objectContaining({ keepalive: false, credentials: "omit" }),
    ]);
  });

  it("takes keepalive room from the page budget it shares with actions", async () => {
    const { fetchMock } = installBrowser();
    fetchMock.mockImplementation(() => new Promise(() => {}));
    const { postAnalyticsBeacon, budget } = await freshModules();
    const half = "x".repeat(
      Math.floor(budget.availableKeepaliveBytes("analytics") / 2),
    );

    postAnalyticsBeacon(ENDPOINT, half);
    postAnalyticsBeacon(ENDPOINT, half);
    postAnalyticsBeacon(ENDPOINT, half);

    expect(sentInit(fetchMock).map((init) => init.keepalive)).toEqual([
      true,
      true,
      false,
    ]);
    expect(budget.availableKeepaliveBytes("action")).toBe(
      budget.ACTION_KEEPALIVE_BODY_BUDGET_BYTES,
    );
  });

  it("goes without keepalive while actions hold the shared budget", async () => {
    const { fetchMock } = installBrowser();
    const { postAnalyticsBeacon, budget } = await freshModules();
    budget.reserveKeepaliveBytes(
      "action",
      budget.ACTION_KEEPALIVE_BODY_BUDGET_BYTES,
    );

    postAnalyticsBeacon(
      ENDPOINT,
      "x".repeat(budget.availableKeepaliveBytes("analytics") + 1),
    );

    expect(sentInit(fetchMock)).toEqual([
      expect.objectContaining({ keepalive: false, credentials: "omit" }),
    ]);
  });

  it("returns its keepalive room once the request settles", async () => {
    const { fetchMock } = installBrowser();
    let settle!: () => void;
    fetchMock.mockImplementation(
      () =>
        new Promise((resolve) => {
          settle = () => resolve(new Response(null, { status: 202 }));
        }),
    );
    const { postAnalyticsBeacon, budget } = await freshModules();
    const pool = budget.availableKeepaliveBytes("analytics");

    postAnalyticsBeacon(ENDPOINT, BODY);
    expect(budget.availableKeepaliveBytes("analytics")).toBe(
      pool - BODY.length,
    );

    settle();
    await vi.waitFor(() =>
      expect(budget.availableKeepaliveBytes("analytics")).toBe(pool),
    );
  });
});
