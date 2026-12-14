// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://notes.claudemcpcontent.com/"}
import { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

import { embedApp } from "../mcp/embed-app.js";
import { MCP_RESULT_VIEW_META_KEY } from "../shared/mcp-result-view.js";
import { McpResultView } from "./mcp-result-view.js";

const APP = "https://notes.example.test";
const PAGE_LINK = `${APP}/pages/page-1`;

const parseTitle = (data: unknown) =>
  (data as { title?: string } | undefined)?.title ?? null;

// Claude blocks nested frames, so the shell mounts the page in its own window
// and that window stays this spec's for good. One test only.
it("draws the answer in Claude, where the page shares the shell's window", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const requests: string[] = [];
  vi.stubGlobal("fetch", async (input: RequestInfo | URL) => {
    const url = input instanceof Request ? input.url : String(input);
    requests.push(url);
    const response = new Response(
      "<!doctype html><html><head></head><body><div id='app'></div></body></html>",
      { headers: { "content-type": "text/html" } },
    );
    Object.defineProperty(response, "url", { value: url });
    return response;
  });

  const deliver = (data: unknown, source: unknown) =>
    setTimeout(() => {
      const event = new MessageEvent("message", {
        data,
        origin: window.location.origin,
      });
      Object.defineProperty(event, "source", { value: source });
      window.dispatchEvent(event);
    }, 0);
  vi.stubGlobal("postMessage", (data: unknown) => deliver(data, window));

  const methods: string[] = [];
  const opened: string[] = [];
  const host = {
    postMessage: (message: {
      id?: number;
      method: string;
      params: { url?: string };
    }) => {
      const { id, method, params } = message;
      methods.push(method);
      const reply = (data: object) =>
        deliver({ jsonrpc: "2.0", ...data }, host);
      if (method === "ui/initialize") {
        reply({ id, result: { hostContext: {} } });
        reply({
          method: "ui/notifications/tool-result",
          params: {
            content: [],
            _meta: {
              [MCP_RESULT_VIEW_META_KEY]: { data: { title: "Plan" } },
              "agent-native/openLink": { webUrl: PAGE_LINK },
            },
          },
        });
      } else if (method === "ui/open-link" && params.url) {
        opened.push(params.url);
        reply({ id, result: {} });
      }
    },
  };
  Object.defineProperty(window, "parent", { configurable: true, value: host });

  const { html } = embedApp({
    source: "result",
    openLabel: "Open in Notes",
    route: "/view/page",
    data: ({ result }) => result,
  });
  if (typeof html !== "function") throw new Error("No shell.");
  const shell = new DOMParser().parseFromString(
    html({ actionName: "create-page", requestOrigin: APP }),
    "text/html",
  );
  const script = shell.querySelector("script");
  if (!script) throw new Error("The shell has no script.");
  script.remove();
  document.replaceChild(
    document.importNode(shell.documentElement, true),
    document.documentElement,
  );
  new Function(script.text)();

  const mount = await vi.waitFor(() => {
    const element = document.querySelector("#app");
    if (!element) throw new Error("The page is not mounted.");
    return element;
  });
  const root = createRoot(mount);
  await act(async () =>
    root.render(
      <McpResultView
        parse={parseTitle}
        openButton="button"
        empty={<p>Open the page to read it.</p>}
      >
        {({ data }) => <h1>{data}</h1>}
      </McpResultView>,
    ),
  );
  await vi.waitFor(async () => {
    await act(() => new Promise<void>((done) => setTimeout(done, 5)));
    expect(document.querySelector("h1")?.textContent).toBe("Plan");
  });

  expect(requests).toEqual([`${APP}/view/page`]);
  expect(document.querySelector("iframe")).toBeNull();
  expect(methods).not.toContain("tools/call");

  const buttons = [...document.querySelectorAll("button")];
  expect(buttons.map((button) => button.textContent)).toEqual([
    "Open in Notes",
  ]);
  expect(opened).toEqual([]);
  await act(async () => buttons.forEach((button) => button.click()));
  await vi.waitFor(() => expect(opened).toEqual([PAGE_LINK]));
  await act(async () => root.unmount());
});
