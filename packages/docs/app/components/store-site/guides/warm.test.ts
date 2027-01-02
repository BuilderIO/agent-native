// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { guideDataUrl, warmGuide } from "./warm";

const link = (path: string) => window.location.origin + path;

describe("guide warmup", () => {
  const fetched = vi.fn(async () => new Response("data"));
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.stubGlobal("fetch", fetched);
    fetched.mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("asks for the same address as React Router", () => {
    expect(guideDataUrl("/apps/reviews/t3/")).toBe(
      "/apps/reviews/t3/_.data?_routes=routes%2Fapps.reviews.%24slug",
    );
    expect(guideDataUrl("/de-DE/apps/alternatives/conductor")).toBe(
      "/de-DE/apps/alternatives/conductor.data?_routes=routes%2F%24locale.apps.alternatives.%24slug",
    );
    expect(guideDataUrl("/de-de/apps/alternatives/visio/")).toBeUndefined();
    expect(guideDataUrl("/apps/reviews/")).toBeUndefined();
    expect(guideDataUrl("/oss-benchmarks/")).toBeUndefined();
  });

  it("loads a page once, and again when its data is no longer fresh", async () => {
    warmGuide(link("/apps/reviews/t3/#overview"), false);
    warmGuide(link("/apps/reviews/t3/"), true);
    expect(fetched).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => undefined);
    vi.setSystemTime(Date.now() + 61_000);
    warmGuide(link("/apps/reviews/t3/"), true);
    expect(fetched).toHaveBeenCalledTimes(2);
  });

  it("loads the link someone points at before the ones waiting", () => {
    fetched.mockImplementation(() => new Promise(() => undefined));
    for (let i = 0; i < 8; i++) warmGuide(link(`/apps/reviews/a${i}/`), false);
    expect(fetched).toHaveBeenCalledTimes(4);
    warmGuide(link("/apps/reviews/a7/"), true);
    expect(fetched).toHaveBeenCalledTimes(5);
    expect(String(fetched.mock.lastCall)).toContain("/a7/");
  });
});
