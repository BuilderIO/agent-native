// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const MODULE_URL = `${window.location.origin}/app/routes/home.tsx`;
const MAP = {
  version: 3,
  sources: ["/app/routes/home.tsx"],
  sourcesContent: ["export default 1;"],
};
const inlineMap = (map: unknown) =>
  `//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(map))}`;

let replies: Array<Record<string, unknown>>;
let listeners: Array<[string, EventListenerOrEventListenerObject]>;

function ask(origin: string) {
  window.dispatchEvent(
    new MessageEvent("message", {
      data: { type: "agent-native:list-source-files", requestId: 7 },
      source: window,
      origin,
    }),
  );
}

beforeEach(async () => {
  replies = [];
  listeners = [];
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, "addEventListener").mockImplementation(((
    type: string,
    listener: EventListenerOrEventListenerObject,
  ) => {
    listeners.push([type, listener]);
    add(type, listener);
  }) as never);
  vi.spyOn(window, "postMessage").mockImplementation(((data: never) => {
    replies.push(data);
  }) as never);
  vi.spyOn(performance, "getEntriesByType").mockReturnValue([
    { name: MODULE_URL },
    { name: "https://cdn.example/lib.js" },
    { name: `${window.location.origin}/logo.png` },
  ] as never);
  vi.resetModules();
  await import("./interact-source.bridge");
});
afterEach(() => {
  for (const [type, listener] of listeners) {
    window.removeEventListener(type, listener);
  }
  vi.restoreAllMocks();
});

describe("interact source bridge", () => {
  it("sends back the source maps of the same-origin modules the page loaded", async () => {
    const fetched: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      fetched.push(url);
      return new Response(`export default 1;\n${inlineMap(MAP)}`);
    });
    ask("http://design.example");
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    expect(fetched).toEqual([MODULE_URL]);
    expect(replies[0]).toMatchObject({
      type: "agent-native:source-files",
      requestId: 7,
      scanned: 1,
      failed: 0,
      maps: [{ mapUrl: MODULE_URL, sources: MAP.sources }],
    });
  });

  it("reports a module it could not read instead of an empty list", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    ask("http://design.example");
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    expect(replies[0]).toMatchObject({ maps: [], scanned: 1, failed: 1 });
  });

  it("ignores a request from an opaque origin", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    ask("null");
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(replies).toHaveLength(0);
  });
});
