import { AgentNativeI18nProvider } from "@agent-native/core/client/i18n";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { vi } from "vitest";

import { TooltipProvider } from "@/components/ui/tooltip";

import createDocument from "../../actions/create-document";
import { messagesByLocale } from "../i18n-data";
import { syncPageViewApi } from "../lib/page-view-api";
import PageViewRoute from "../routes/view.page";

export const CONTENT_ORIGIN = "https://content.example.test";
export const PAGE_LINK = `${CONTENT_ORIGIN}/_agent-native/open?app=content&view=editor&documentId=page-1`;
export const PAGE = {
  id: "page-1",
  title: "Plan",
  icon: null,
  content: "## Goals\n\nShip the first version.",
};

type ToolResult = Record<string, unknown>;

interface HostMessage {
  id?: number;
  method: string;
  params: { url?: string; name?: string; arguments?: unknown };
}

export async function openPageViewInClaude(
  result: ToolResult,
  answer: ToolResult = {},
) {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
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

  const toolCalls: Array<{ name: string | undefined; arguments: unknown }> = [];
  const opened: string[] = [];
  const host = {
    postMessage: ({ id, method, params }: HostMessage) => {
      const reply = (data: object) =>
        deliver({ jsonrpc: "2.0", ...data }, host);
      if (method === "ui/initialize") {
        reply({ id, result: { hostContext: {} } });
        reply({
          method: "ui/notifications/tool-input",
          params: { arguments: { title: PAGE.title, content: PAGE.content } },
        });
        reply({ method: "ui/notifications/tool-result", params: result });
      } else if (method === "tools/call") {
        toolCalls.push({ name: params.name, arguments: params.arguments });
        reply({ id, result: answer });
      } else if (method === "ui/open-link" && params.url) {
        opened.push(params.url);
        reply({ id, result: {} });
      }
    },
  };
  Object.defineProperty(window, "parent", { configurable: true, value: host });

  const html = createDocument.mcpApp?.resource?.html;
  if (typeof html !== "function") throw new Error("No shell.");
  const shell = new DOMParser().parseFromString(
    html({
      actionName: "create-document",
      appId: "content",
      requestOrigin: CONTENT_ORIGIN,
      resultView: { openPath: "/_agent-native/open", canRead: true },
    }),
    "text/html",
  );
  const script = shell.querySelector("script");
  if (!script) throw new Error("The shell has no script.");
  script.remove();
  document.replaceChild(
    document.importNode(shell.documentElement, true),
    document.documentElement,
  );
  // The shell keeps telling the host its height for a few seconds after it
  // draws. Keep every timer it starts, so closing the view stops them before
  // the test's page goes away and the worker runs another file.
  const timeouts = vi.spyOn(globalThis, "setTimeout");
  const intervals = vi.spyOn(globalThis, "setInterval");
  new Function(script.text)();

  const mount = await vi.waitFor(() => {
    const element = document.querySelector("#app");
    if (!element) throw new Error("The page is not mounted.");
    return element;
  });
  syncPageViewApi(true);
  const root = createRoot(mount);
  await act(async () =>
    root.render(
      <MemoryRouter initialEntries={["/view/page"]}>
        <AgentNativeI18nProvider
          initialLocale="en-US"
          persistPreference={false}
          catalog={{
            sourceLocale: "en-US",
            messages: messagesByLocale["en-US"],
          }}
        >
          <TooltipProvider>
            <QueryClientProvider client={new QueryClient()}>
              <PageViewRoute />
            </QueryClientProvider>
          </TooltipProvider>
        </AgentNativeI18nProvider>
      </MemoryRouter>,
    ),
  );
  await vi.waitFor(async () => {
    await act(() => new Promise<void>((done) => setTimeout(done, 5)));
    if (!mount.querySelector("h1")) throw new Error("No page is drawn.");
  });
  const close = async () => {
    await act(async () => root.unmount());
    for (const timer of timeouts.mock.results) {
      if (timer.type === "return") clearTimeout(timer.value);
    }
    for (const timer of intervals.mock.results) {
      if (timer.type === "return") clearInterval(timer.value);
    }
    timeouts.mockRestore();
    intervals.mockRestore();
  };
  return { root, mount, requests, toolCalls, opened, close };
}
