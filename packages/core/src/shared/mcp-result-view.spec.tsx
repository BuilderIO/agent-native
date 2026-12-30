// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, onTestFinished, vi } from "vitest";

import { McpResultView } from "../client/mcp-result-view.js";
import { embedApp } from "../mcp/embed-app.js";
import { PAGE_LINK, runShell } from "../mcp/result-view-shell.harness.js";
import type { McpResultViewState } from "./mcp-result-view.js";

/**
 * The protocol as views that hosts already keep speak it. A host keeps a
 * view's result, and some hosts its shell too, from the tool call on: the
 * server answers an old view's address with today's shell, and a kept shell
 * loads today's page. So these values can't change without breaking those
 * views.
 */
const KEPT = {
  metaKey: "agent-native/resultView",
  codeParam: "agent-native-result-view",
  hello: "agentNative.resultViewHello",
  ready: "agentNative.resultViewReady",
} as const;

const ANSWER: McpResultViewState = {
  status: "ready",
  data: { title: "Plan" },
  truncated: false,
  openUrl: PAGE_LINK,
  openLabel: "Open in Notes",
};

afterEach(() => {
  vi.useRealTimers();
});

it("draws, in today's shell, a result a host kept from an earlier call", async () => {
  vi.useFakeTimers();
  const view = await runShell({
    view: embedApp({
      source: "result",
      openLabel: "Open in Notes",
      route: "/view/page",
      data: ({ result }) => result,
    }),
    result: {
      content: [],
      _meta: {
        [KEPT.metaKey]: { data: { title: "Plan" } },
        "agent-native/openLink": { webUrl: PAGE_LINK },
      },
    },
  });
  await view.loadFrame();
  const code = new URLSearchParams(view.src()?.hash.slice(1)).get(
    KEPT.codeParam,
  );
  const port = await view.connect({ type: KEPT.ready, nonce: code });
  expect(port.received).toEqual([ANSWER]);
});

it("connects today's page to a shell a host kept from an earlier call", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  const code = "5f".repeat(16);
  window.location.hash = `#${KEPT.codeParam}=${code}`;
  const posts: Array<{ data: unknown; ports: MessagePort[] }> = [];
  const keptShell = {
    postMessage: (data: unknown, _origin: string, ports: MessagePort[] = []) =>
      posts.push({ data, ports }),
  };
  const { parent } = window;
  Object.defineProperty(window, "parent", {
    configurable: true,
    value: keptShell,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  onTestFinished(async () => {
    await act(async () => root.unmount());
    for (const { ports } of posts) for (const port of ports) port.close();
    container.remove();
    window.location.hash = "";
    window.name = "";
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: parent,
    });
    vi.unstubAllGlobals();
  });

  await act(async () =>
    root.render(
      <McpResultView
        parse={(data) => (data as { title?: string } | null)?.title ?? null}
        openButton="button"
        empty={<p>Open the page to read it.</p>}
      >
        {({ data }) => <h1>{data}</h1>}
      </McpResultView>,
    ),
  );
  expect(posts.map(({ data }) => data)).toEqual([
    { type: KEPT.ready, nonce: code },
  ]);
  const ports = posts.flatMap((post) => post.ports);
  expect(ports).toHaveLength(1);

  for (const port of ports) port.postMessage(ANSWER);
  await vi.waitFor(async () => {
    await act(() => new Promise<void>((done) => setTimeout(done, 5)));
    expect(container.querySelector("h1")?.textContent).toBe("Plan");
  });

  // The kept shell's frame loaded again, so it says hello.
  await act(async () => {
    const hello = new MessageEvent("message", { data: { type: KEPT.hello } });
    Object.defineProperty(hello, "source", { value: keptShell });
    window.dispatchEvent(hello);
  });
  expect(posts.map(({ data }) => data)).toEqual([
    { type: KEPT.ready, nonce: code },
    { type: KEPT.ready, nonce: code },
  ]);
});
