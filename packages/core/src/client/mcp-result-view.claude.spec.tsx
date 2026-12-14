// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://notes.claudemcpcontent.com/"}
import { act } from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import { expect, it, onTestFinished, vi } from "vitest";

import { embedApp } from "../mcp/embed-app.js";
import { MCP_RESULT_VIEW_META_KEY } from "../shared/mcp-result-view.js";
import { clickAsUser } from "./mcp-result-view.harness.js";
import { McpResultView } from "./mcp-result-view.js";

const APP = "https://notes.example.test";
const PAGE_LINK = `${APP}/pages/page-1`;

const parseTitle = (data: unknown) =>
  (data as { title?: string } | undefined)?.title ?? null;

const title = (
  <McpResultView
    parse={parseTitle}
    openButton="button"
    empty={<p>Open the page to read it.</p>}
  >
    {({ data }) => <h1>{data}</h1>}
  </McpResultView>
);

/**
 * Claude blocks nested frames, so the shell mounts the page in its own window.
 * Runs the real shell in this spec's window; the page's script draws the
 * component, so nothing is drawn unless the shell ran that script.
 */
async function showInClaude(pageUrl: string, draw: (app: HTMLElement) => Root) {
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
    if (target instanceof HTMLElement) root = draw(target);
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
  document.replaceChildren(document.importNode(shell.documentElement, true));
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

const drawInElement = (app: HTMLElement) => {
  const root = createRoot(app);
  root.render(title);
  return root;
};

/** As a framework's page does: React owns `<html>` and everything in it. */
const hydrateDocument = () =>
  hydrateRoot(
    document,
    <html>
      <head />
      <body>
        <main>{title}</main>
      </body>
    </html>,
    { onRecoverableError: () => {} },
  );

const eventually = (check: () => void) =>
  vi.waitFor(async () => {
    await act(() => new Promise<void>((done) => setTimeout(done, 5)));
    check();
  });

it("runs no page from another origin in the shell's window", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  const { pageScriptRan, opened } = await showInClaude(
    "https://elsewhere.example.test/view/page",
    drawInElement,
  );
  await eventually(() =>
    expect(document.body.textContent).toContain("could not load here"),
  );
  expect(pageScriptRan).not.toHaveBeenCalled();
  const open = document.querySelector<HTMLElement>("[data-result-view-open]");
  if (!open) throw new Error("The fallback has no button.");
  open.click();
  clickAsUser(open);
  await eventually(() => expect(opened).toEqual([PAGE_LINK]));
});

// The page takes over this spec's document, so these stay the last tests. The
// whole document goes first: React never listens on a document that an earlier
// root in it has marked.
it.each([
  ["the whole document", hydrateDocument, undefined],
  ["one element", drawInElement, "Open in Notes"],
])(
  "draws the answer in Claude in a page that owns %s",
  async (_name, draw, labelOnBody) => {
    const { requests, methods, opened } = await showInClaude(
      `${APP}/view/page`,
      draw,
    );
    await eventually(() =>
      expect(document.querySelector("h1")?.textContent).toBe("Plan"),
    );
    expect(document.body.dataset["openLabel"]).toBe(labelOnBody);

    expect(requests).toEqual([`${APP}/view/page`]);
    expect(document.querySelector("iframe")).toBeNull();
    expect(methods).not.toContain("tools/call");

    const buttons = [...document.querySelectorAll("button")];
    expect(buttons.map((button) => button.textContent)).toEqual([
      "Open in Notes",
    ]);
    expect(opened).toEqual([]);
    await act(async () => {
      for (const button of buttons) {
        button.click();
        clickAsUser(button);
      }
    });
    await eventually(() => expect(opened).toEqual([PAGE_LINK]));
  },
);
