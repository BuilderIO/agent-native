import { createCsrfMiddleware } from "@agent-native/core/testing";
import {
  H3Event,
  createApp,
  createRouter,
  defineEventHandler,
  type EventHandler,
} from "h3";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  record: vi.fn(),
}));

vi.mock("../lib/first-party-analytics.js", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../lib/first-party-analytics.js")>()),
  recordAnalyticsEvents: mocks.record,
}));

import { handleAnalyticsTrack } from "../handlers/first-party-analytics.js";
import registerAnalyticsCsrfExemptions, {
  ANALYTICS_TRACK_PATH,
} from "./csrf-exemptions.js";

const BEACON_HEADERS = {
  cookie: "better-auth.session_token=signed-in-visitor",
  "content-type": "text/plain;charset=UTF-8",
  "sec-fetch-site": "cross-site",
};
const BEACON_BODY = JSON.stringify({
  publicKey: "anpk_public",
  event: "pageview",
});

const WRITE_ROUTE_FILES = Object.keys(
  import.meta.glob(["../routes/api/**/*.ts", "!../routes/api/**/*.spec.ts"]),
).filter((file) => !/\.(?:get|head|options)\.ts$/.test(file));

function routePath(file: string): string {
  return file
    .replace(/^\.\.\/routes/, "")
    .replace(/\.(?:post|put|patch|delete)?\.?ts$/, "")
    .replace(/\/index$/, "")
    .replace(/\[\.\.\.[^\]]+\]|\[[^\]]+\]/g, "x");
}

const WRITE_PATHS = WRITE_ROUTE_FILES.map(routePath);

function appWith(
  path: string,
  handler: EventHandler = defineEventHandler(() => "ok"),
) {
  const app = createApp();
  app.use(createCsrfMiddleware());
  const router = createRouter();
  router.use(path, handler);
  app.use(router);
  return app;
}

beforeAll(() => {
  registerAnalyticsCsrfExemptions();
});

beforeEach(() => {
  mocks.record.mockReset();
  mocks.record.mockResolvedValue({ accepted: 1, suppressedTestIdentity: 0 });
});

describe("analytics CSRF exemptions", () => {
  it("lets a signed-in visitor's cross-site beacon reach the track handler", async () => {
    const res = await appWith(
      ANALYTICS_TRACK_PATH,
      handleAnalyticsTrack,
    ).request(`https://analytics.example.test${ANALYTICS_TRACK_PATH}`, {
      method: "POST",
      headers: BEACON_HEADERS,
      body: BEACON_BODY,
    });

    expect(res.status).toBe(202);
    expect(mocks.record).toHaveBeenCalledWith("anpk_public", [
      expect.objectContaining({ event: "pageview" }),
    ]);
  });

  it("finds the app's write routes", () => {
    expect(WRITE_PATHS).toEqual(
      expect.arrayContaining([
        ANALYTICS_TRACK_PATH,
        "/api/analytics/replay",
        "/api/events/track",
        "/api/credentials",
      ]),
    );
  });

  it.each(WRITE_PATHS.filter((path) => path !== ANALYTICS_TRACK_PATH))(
    "still rejects a cookie-carrying cross-site POST to %s",
    async (path) => {
      const res = await appWith(path).request(
        `https://analytics.example.test${path}`,
        { method: "POST", headers: BEACON_HEADERS, body: BEACON_BODY },
      );
      expect(res.status).toBe(403);
    },
  );

  it("never reads the cookie or the session while recording", async () => {
    const request = new Request(
      `https://analytics.example.test${ANALYTICS_TRACK_PATH}`,
      { method: "POST", headers: BEACON_HEADERS, body: BEACON_BODY },
    );
    const readHeader = request.headers.get.bind(request.headers);
    const headerReads = vi
      .spyOn(request.headers, "get")
      .mockImplementation((name) => {
        if (name.toLowerCase() === "cookie") {
          throw new Error("track handler read the cookie header");
        }
        return readHeader(name);
      });
    const event = new H3Event(request);
    Object.defineProperty(event.context, "__anSessionCache", {
      get() {
        throw new Error("track handler read the session");
      },
      set() {
        throw new Error("track handler resolved the session");
      },
    });

    const reply = await handleAnalyticsTrack(event);

    expect(reply).toMatchObject({ success: true, accepted: 1 });
    expect(event.res.status).toBe(202);
    expect(headerReads).toHaveBeenCalled();
  });
});
