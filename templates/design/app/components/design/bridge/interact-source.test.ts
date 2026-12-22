// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const HOST = "http://design.example";
const MODULE_URL = `${window.location.origin}/app/routes/home.tsx`;
const MAP = {
  version: 3,
  sources: ["/app/routes/home.tsx", "/node_modules/react/index.js"],
  sourcesContent: ["export default 1;", "react"],
};
const inlineMap = (map: unknown) =>
  `//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(map))}`;

let replies: Array<Record<string, unknown>>;
let listeners: Array<[string, EventListenerOrEventListenerObject]>;

function ask(origin: string, source: unknown = window) {
  window.dispatchEvent(
    new MessageEvent("message", {
      data: { type: "agent-native:list-source-files", requestId: 7 },
      source: source as Window,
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
  const installer = document.createElement("script");
  installer.setAttribute("data-host-origin", HOST);
  Object.defineProperty(document, "currentScript", {
    configurable: true,
    value: installer,
  });
  vi.resetModules();
  await import("./interact-source.bridge");
});
afterEach(() => {
  for (const [type, listener] of listeners) {
    window.removeEventListener(type, listener);
  }
  Object.defineProperty(document, "currentScript", {
    configurable: true,
    value: null,
  });
  vi.restoreAllMocks();
});

describe("interact source bridge", () => {
  it("sends the app's own files from the loaded modules' source maps", async () => {
    const fetched: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      fetched.push(url);
      return new Response(`export default 1;\n${inlineMap(MAP)}`);
    });
    ask(HOST);
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    expect(fetched).toEqual([MODULE_URL]);
    expect(replies[0]).toMatchObject({
      type: "agent-native:source-files",
      requestId: 7,
      scanned: 1,
      failed: 0,
      truncated: false,
      maps: [
        {
          mapUrl: MODULE_URL,
          sources: ["/app/routes/home.tsx"],
          sourcesContent: ["export default 1;"],
        },
      ],
    });
  });

  it("reports a module it could not read instead of an empty list", async () => {
    vi.stubGlobal("fetch", async () => new Response("", { status: 500 }));
    ask(HOST);
    await vi.waitFor(() => expect(replies).toHaveLength(1));
    expect(replies[0]).toMatchObject({ maps: [], scanned: 1, failed: 1 });
  });

  it("answers only the host that installed it, and only its parent window", () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    ask("https://elsewhere.example");
    ask("null");
    ask(HOST, {});
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(replies).toHaveLength(0);
  });
});
