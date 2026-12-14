// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://notes.claudemcpcontent.com/"}
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { expect, it, onTestFinished, vi } from "vitest";

import { embedApp } from "../mcp/embed-app.js";
import { MCP_RESULT_VIEW_META_KEY } from "../shared/mcp-result-view.js";
import { McpResultView } from "./mcp-result-view.js";

const APP = "https://notes.example.test";
const PAGE_LINK = `${APP}/pages/page-1`;

const parseTitle = (data: unknown) =>
  (data as { title?: string } | undefined)?.title ?? null;

/**
 * Claude blocks nested frames, so the shell mounts the page in its own window.
 * Runs the real shell in this spec's window; the page's script draws the
 * component, so nothing is drawn unless the shell ran that script.
 */
async function showInClaude(pageUrl: string) {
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
    requests.push(input instanceof Request ? input.url : String(input));
    const response = new Response(
      `<!doctype html><html><head></head><body><div id="app"></div><script>
        document.querySelector("#app").dispatchEvent(
          new Event("page-script", { bubbles: true }),
        );
      </script></body></html>`,
      { headers: { "content-type": "text/html" } },
    );
    Object.defineProperty(response, "url", { value: pageUrl });
    return response;
  });

  const pageScriptRan = vi.fn();
  let root: Root | undefined;
  const runPage = ({ target }: Event) => {
    pageScriptRan();
    if (!(target instanceof HTMLElement)) return;
    root = createRoot(target);
    root.render(
      <McpResultView
        parse={parseTitle}
        openButton="button"
        empty={<p>Open the page to read it.</p>}
      >
        {({ data }) => <h1>{data}</h1>}
      </McpResultView>,
    );
  };
  document.addEventListener("page-script", runPage);

  const deliver = (data: unknown, source: unknown, ports: unknown[] = []) =>
    setTimeout(() => {
      const event = new MessageEvent("message", {
        data,
        origin: window.location.origin,
      });
      Object.defineProperty(event, "source", { value: source });
      Object.defineProperty(event, "ports", { value: ports });
      window.dispatchEvent(event);
    }, 0);
  vi.stubGlobal(
    "postMessage",
    (data: unknown, _origin: string, ports: MessagePort[]) =>
      deliver(data, window, ports),
  );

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
  const listen = vi.spyOn(window, "addEventListener");
  const timers = vi.spyOn(window, "setTimeout");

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
  onTestFinished(async () => {
    await act(async () => root?.unmount());
    document.removeEventListener("page-script", runPage);
    for (const [type, listener, options] of listen.mock.calls) {
      window.removeEventListener(type, listener, options);
    }
    for (const timer of timers.mock.results) {
      if (timer.type === "return") clearTimeout(timer.value);
    }
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });
  return { requests, methods, opened, pageScriptRan };
}

const eventually = (check: () => void) =>
  vi.waitFor(async () => {
    await act(() => new Promise<void>((done) => setTimeout(done, 5)));
    check();
  });

it("runs no page from another origin in the shell's window", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { pageScriptRan, opened } = await showInClaude(
    "https://elsewhere.example.test/view/page",
  );
  await eventually(() =>
    expect(document.body.textContent).toContain("could not load here"),
  );
  expect(pageScriptRan).not.toHaveBeenCalled();
  document.querySelector<HTMLElement>("[data-result-view-open]")?.click();
  await eventually(() => expect(opened).toEqual([PAGE_LINK]));
});

// The page takes over this spec's document, so this stays the last test.
it("draws the answer in Claude, where the page shares the shell's window", async () => {
  const { requests, methods, opened } = await showInClaude(`${APP}/view/page`);
  await eventually(() =>
    expect(document.querySelector("h1")?.textContent).toBe("Plan"),
  );

  expect(requests).toEqual([`${APP}/view/page`]);
  expect(document.querySelector("iframe")).toBeNull();
  expect(methods).not.toContain("tools/call");

  const buttons = [...document.querySelectorAll("button")];
  expect(buttons.map((button) => button.textContent)).toEqual([
    "Open in Notes",
  ]);
  expect(opened).toEqual([]);
  await act(async () => buttons.forEach((button) => button.click()));
  await eventually(() => expect(opened).toEqual([PAGE_LINK]));
});
