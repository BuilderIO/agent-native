// @vitest-environment jsdom
import { parseHTML } from "linkedom";
import { act, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from "vitest";

import type { ActionMcpAppResourceConfig } from "../action.js";
import { embedApp } from "../mcp/embed-app.js";
import { MCP_RESULT_VIEW_META_KEY } from "../shared/mcp-result-view.js";
import { McpResultView } from "./mcp-result-view.js";

const APP = "https://notes.example.test";
const PAGE_LINK = `${APP}/_agent-native/open?app=notes&view=page&pageId=page-1`;
const PAGE = { title: "Plan", body: "Ship the first version." };

const pageView = embedApp({
  source: "result",
  title: "Page",
  openLabel: "Open in Notes",
  route: "/view/page",
  height: 400,
  data: ({ result }) => result,
  read: { tool: "get-page", args: { id: ["input.id", "link.pageId"] } },
});

const signupsView = embedApp({
  source: "result",
  title: "Signups",
  openLabel: "Open in Reports",
  route: "/view/signups",
  data: ({ result }) => result,
});

function AppButton(props: { onClick: () => void; children: ReactNode }) {
  return <button type="button" {...props} />;
}

const parsePage = (data: unknown): typeof PAGE | null => {
  const page = data as Partial<typeof PAGE> | undefined;
  return typeof page?.title === "string" && typeof page.body === "string"
    ? { title: page.title, body: page.body }
    : null;
};

function PageView() {
  return (
    <McpResultView
      parse={parsePage}
      openButton={AppButton}
      loading={<p>Loading the page</p>}
      empty={<p>Open the page to read it.</p>}
    >
      {({ data, truncated }) => (
        <article>
          <h1>{data.title}</h1>
          <p>{data.body}</p>
          <a href="https://docs.example.test/guide">Guide</a>
          <a href="#goals">Goals</a>
          {truncated ? <p>The rest is in Notes.</p> : null}
        </article>
      )}
    </McpResultView>
  );
}

interface Signups {
  weeks: Array<{ week: string; count: number }>;
}

const parseSignups = (data: unknown): Signups | null => {
  const weeks = (data as Partial<Signups> | undefined)?.weeks;
  return Array.isArray(weeks) ? { weeks } : null;
};

function SignupsView() {
  return (
    <McpResultView
      parse={parseSignups}
      openButton={AppButton}
      empty={<p>No signups to show.</p>}
    >
      {({ data }) => (
        <ul>
          {data.weeks.map(({ week, count }) => (
            <li key={week}>{`${week}: ${count}`}</li>
          ))}
        </ul>
      )}
    </McpResultView>
  );
}

type ToolResult = Record<string, unknown>;

const LINK_BLOCK = {
  type: "text",
  text: `\n\n[Open page →](${PAGE_LINK})`,
};

/** What the server answers, kept whole by T3 Code, claude.ai and ChatGPT. */
const STORED_RESULT: ToolResult = {
  content: [{ type: "text", text: "Plan (page-1) is ready." }, LINK_BLOCK],
  _meta: {
    [MCP_RESULT_VIEW_META_KEY]: { data: PAGE },
    "agent-native/openLink": { label: "Open page", webUrl: PAGE_LINK },
  },
};

/** Claude Desktop hands a view only `content` and `isError`. */
const CONTENT_ONLY_RESULT: ToolResult = { content: STORED_RESULT.content };

const PAGE_READ: ToolResult = {
  content: [{ type: "text", text: JSON.stringify(PAGE) }],
};

/** The requests a view sends its host that this host answers or records. */
type ViewRequest =
  | { method: "ui/initialize"; id: number }
  | {
      method: "tools/call";
      id: number;
      params: { name: string; arguments: unknown };
    }
  | { method: "ui/open-link"; id: number; params: { url: string } }
  | {
      method: "ui/notifications/size-changed";
      params: { height: number };
    }
  | { method: "ui/notifications/initialized" };

interface HostOptions {
  host?: "mcp-apps" | "chatgpt";
  view?: ActionMcpAppResourceConfig;
  result?: ToolResult;
  input?: Record<string, unknown>;
  callTool?: (name: string) => Promise<ToolResult>;
  pageOrigin?: string;
}

const resizes = new Set<() => void>();

/**
 * Runs the real shell in a fake host. Its frame's window is this spec's own,
 * so a page rendered here talks to the shell as it would from the frame.
 */
async function showView(
  page: ReactNode,
  {
    host = "mcp-apps",
    view = pageView,
    result = STORED_RESULT,
    input = {},
    callTool = async () => {
      throw new Error("This thread's agent is stopped.");
    },
    pageOrigin = "null",
  }: HostOptions = {},
) {
  if (typeof view.html !== "function") throw new Error("No shell.");
  const { document: shell } = parseHTML(
    view.html({
      actionName: "create-page",
      appId: "notes",
      requestOrigin: APP,
      basePath: "/notes",
    }),
  );
  const script = shell.querySelector("script")?.textContent ?? "";
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const toShell = (type: string, event: Record<string, unknown> = {}) =>
    setTimeout(() => {
      for (const listener of listeners.get(type) ?? []) listener(event);
    }, 0);

  const toolCalls: Array<{ name: string; arguments: unknown }> = [];
  const opened: string[] = [];
  const heights: number[] = [];
  const called = (name: string, args: unknown) => {
    toolCalls.push({ name, arguments: args });
    return callTool(name);
  };

  const frameWindow = {
    postMessage: (data: unknown) =>
      setTimeout(() => {
        const event = new MessageEvent("message", { data });
        Object.defineProperty(event, "source", { value: shellWindow });
        window.dispatchEvent(event);
      }, 0),
  };
  const shellWindow = {
    postMessage: (data: unknown) =>
      toShell("message", { data, source: frameWindow, origin: pageOrigin }),
  };
  const createElement = shell.createElement.bind(shell);
  shell.createElement = ((tag: string) => {
    const element = createElement(tag);
    if (tag === "iframe") {
      Object.defineProperty(element, "contentWindow", { value: frameWindow });
    }
    return element;
  }) as typeof shell.createElement;

  const hostWindow = {
    postMessage: (message: ViewRequest) => {
      if (host === "chatgpt") return;
      const reply = (data: Record<string, unknown>) =>
        toShell("message", {
          source: hostWindow,
          data: { jsonrpc: "2.0", ...data },
        });
      if (message.method === "ui/initialize") {
        reply({
          id: message.id,
          result: { hostContext: { displayMode: "inline" } },
        });
        reply({
          method: "ui/notifications/tool-input",
          params: { arguments: input },
        });
        reply({ method: "ui/notifications/tool-result", params: result });
      } else if (message.method === "tools/call") {
        const { id, params } = message;
        called(params.name, params.arguments).then(
          (answer) => reply({ id, result: answer }),
          (error: Error) =>
            reply({ id, error: { code: -32000, message: error.message } }),
        );
      } else if (message.method === "ui/open-link") {
        opened.push(message.params.url);
        reply({ id: message.id, result: {} });
      } else if (message.method === "ui/notifications/size-changed") {
        heights.push(message.params.height);
      }
    },
  };
  const openai = {
    toolInput: input,
    toolOutput: (result.structuredContent ?? null) as unknown,
    toolResponseMetadata: (result._meta ?? null) as unknown,
    displayMode: "inline",
    theme: "light",
    locale: "en-US",
    callTool: called,
    openExternal: async ({ href }: { href: string }) => {
      opened.push(href);
    },
    notifyIntrinsicHeight: ({ height }: { height: number }) => {
      heights.push(height);
    },
  };
  const shellGlobal = {
    ...(host === "chatgpt" ? { openai } : {}),
    parent: hostWindow,
    location: {
      href: "https://view-host.example.test/",
      hostname: "view-host.example.test",
      search: "",
    },
    screen: { availHeight: 900 },
    addEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners.set(type, (listeners.get(type) ?? new Set()).add(listener));
    },
    removeEventListener: (type: string, listener: (event: unknown) => void) => {
      listeners.get(type)?.delete(listener);
    },
    setTimeout,
    clearTimeout,
    visualViewport: null,
  };
  const request = vi.fn();
  new Function(
    "window",
    "document",
    "navigator",
    "fetch",
    "setTimeout",
    "clearTimeout",
    "requestAnimationFrame",
    script,
  )(
    shellGlobal,
    shell,
    { userAgent: "Fake host" },
    request,
    setTimeout,
    clearTimeout,
    (run: () => void) => setTimeout(run, 0),
  );
  const settle = () =>
    act(async () => {
      for (let round = 0; round < 10; round += 1) {
        await vi.advanceTimersByTimeAsync(100);
      }
    });
  await settle();

  const stage = shell.querySelector("[data-stage]");
  if (!stage) throw new Error("The shell has no stage.");
  const frame = () => stage.querySelector("iframe");
  const container = document.createElement("div");
  document.body.append(container);
  const { parent } = window;
  Object.defineProperty(window, "parent", {
    configurable: true,
    value: shellWindow,
  });
  const root = createRoot(container);
  if (frame()) await act(async () => root.render(page));
  await settle();
  onTestFinished(async () => {
    await act(async () => root.unmount());
    container.remove();
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: parent,
    });
  });

  const buttons = () => [...container.querySelectorAll("button")];
  return {
    toolCalls,
    opened,
    heights,
    request,
    openai,
    settle,
    stage,
    frame,
    text: () => container.textContent,
    buttons: () => buttons().map((button) => button.textContent),
    click: async (selector: string) => {
      const target = container.querySelector<HTMLElement>(selector);
      if (!target) throw new Error(`The view has no ${selector}.`);
      const click = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      await act(async () => target.dispatchEvent(click));
      await settle();
      return click;
    },
    postToShell: async (event: Record<string, unknown>) => {
      toShell("message", event);
      await settle();
    },
    fireGlobals: async () => {
      toShell("openai:set_globals");
      await settle();
    },
    resize: async () => {
      for (const resized of resizes) resized();
      await settle();
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly resized: () => void) {}
      observe() {
        resizes.add(this.resized);
      }
      disconnect() {
        resizes.delete(this.resized);
      }
    },
  );
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  resizes.clear();
});

describe("a view that draws the tool's answer", () => {
  const chatGptEnvelope: ToolResult = {
    _meta: { mcp_tool_result: STORED_RESULT },
  };

  it.each([
    ["an MCP Apps host such as T3 Code", "mcp-apps", STORED_RESULT],
    ["ChatGPT", "chatgpt", STORED_RESULT],
    ["ChatGPT's whole-result metadata", "chatgpt", chatGptEnvelope],
  ] as const)(
    "draws a stored result in %s with no call and no sign-in",
    async (_name, host, result) => {
      const view = await showView(<PageView />, { host, result });

      expect(view.text()).toContain("Ship the first version.");
      expect(view.text()).not.toContain("The rest is in Notes.");
      expect(view.frame()?.getAttribute("src")).toBe(`${APP}/notes/view/page`);
      expect(view.toolCalls).toEqual([]);
      expect(view.request).not.toHaveBeenCalled();

      expect(view.buttons()).toEqual(["Open in Notes"]);
      expect(view.opened).toEqual([]);
      await view.click("button");
      expect(view.opened).toEqual([PAGE_LINK]);
    },
  );

  it("says when the answer was cut", async () => {
    const view = await showView(<PageView />, {
      result: {
        ...STORED_RESULT,
        _meta: {
          ...(STORED_RESULT._meta as object),
          [MCP_RESULT_VIEW_META_KEY]: { data: PAGE, truncated: true },
        },
      },
    });
    expect(view.text()).toContain("The rest is in Notes.");
  });

  it("draws a second app piece with the same parts", async () => {
    const weeks = [
      { week: "Nov 30", count: 12 },
      { week: "Dec 7", count: 19 },
    ];
    const reportLink = `${APP}/reports/signups`;
    const view = await showView(<SignupsView />, {
      view: signupsView,
      result: {
        content: [],
        _meta: {
          [MCP_RESULT_VIEW_META_KEY]: { data: { weeks } },
          "agent-native/openLink": { webUrl: reportLink },
        },
      },
    });
    expect(view.frame()?.getAttribute("src")).toBe(`${APP}/notes/view/signups`);
    expect(view.text()).toContain("Dec 7: 19");
    expect(view.buttons()).toEqual(["Open in Reports"]);
    await view.click("button");
    expect(view.opened).toEqual([reportLink]);
  });

  it("is as tall as its piece, up to the height it was given", async () => {
    let height = 90;
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(
      () => height,
    );
    const view = await showView(<PageView />);
    await view.resize();
    expect(view.heights.at(-1)).toBe(180);

    height = 2_000;
    await view.resize();
    expect(view.heights.at(-1)).toBe(400);
  });

  it("opens a link in the piece in the browser, not in the view", async () => {
    const view = await showView(<PageView />);
    const outside = await view.click('a[href^="https://docs"]');
    expect(outside.defaultPrevented).toBe(true);
    expect(view.opened).toEqual(["https://docs.example.test/guide"]);

    const anchor = await view.click('a[href="#goals"]');
    expect(anchor.defaultPrevented).toBe(false);
    expect(view.opened).toHaveLength(1);
  });
});

describe("a view whose host kept the answer from it", () => {
  it.each([
    ["the tool's input", { id: "page-7" }, "page-7"],
    ["the result's link", {}, "page-1"],
  ])(
    "reads the page again with an id from %s",
    async (_source, input, expectedId) => {
      const view = await showView(<PageView />, {
        result: CONTENT_ONLY_RESULT,
        input,
        callTool: async () => PAGE_READ,
      });
      expect(view.toolCalls).toEqual([
        { name: "get-page", arguments: { id: expectedId } },
      ]);
      expect(view.text()).toContain("Ship the first version.");
      expect(view.buttons()).toEqual(["Open in Notes"]);
      await view.click("button");
      expect(view.opened).toEqual([PAGE_LINK]);
    },
  );

  it("draws the read tool's own result view answer, cut flag and all", async () => {
    const view = await showView(<PageView />, {
      result: CONTENT_ONLY_RESULT,
      callTool: async () => ({
        content: [{ type: "text", text: "Read Plan." }],
        _meta: {
          [MCP_RESULT_VIEW_META_KEY]: { data: PAGE, truncated: true },
        },
      }),
    });
    expect(view.text()).toContain("Ship the first version.");
    expect(view.text()).toContain("The rest is in Notes.");
  });

  it.each([
    [
      "rejects the call",
      async () => {
        throw new Error("This thread's agent is stopped.");
      },
    ],
    [
      "answers with an error",
      async () => ({
        isError: true,
        content: [{ type: "text", text: "Page not found." }],
      }),
    ],
    ["answers with something else", async () => ({ content: [] })],
  ])(
    "shows the empty state and the button when the host %s",
    async (_name, callTool) => {
      vi.spyOn(console, "warn").mockImplementation(() => {});
      const view = await showView(<PageView />, {
        result: CONTENT_ONLY_RESULT,
        callTool,
      });
      expect(view.toolCalls).toHaveLength(1);
      expect(view.text()).toContain("Open the page to read it.");
      expect(view.buttons()).toEqual(["Open in Notes"]);
      await view.click("button");
      expect(view.opened).toEqual([PAGE_LINK]);
    },
  );

  it("calls nothing for a tool that declared no read tool", async () => {
    const view = await showView(<SignupsView />, {
      view: signupsView,
      result: CONTENT_ONLY_RESULT,
    });
    expect(view.toolCalls).toEqual([]);
    expect(view.text()).toContain("No signups to show.");
    expect(view.buttons()).toEqual(["Open in Reports"]);
  });

  it("calls nothing after a call that failed", async () => {
    const view = await showView(<PageView />, {
      result: {
        isError: true,
        content: [{ type: "text", text: "The page was not saved." }],
      },
      input: { id: "page-7" },
    });
    expect(view.toolCalls).toEqual([]);
    expect(view.text()).toBe("Open the page to read it.");
    expect(view.buttons()).toEqual([]);
  });

  it("draws ChatGPT's answer when its metadata comes after its output", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const view = await showView(<PageView />, {
      host: "chatgpt",
      result: { structuredContent: { id: "page-1", url: PAGE_LINK } },
    });
    expect(view.text()).toContain("Open the page to read it.");

    view.openai.toolResponseMetadata = STORED_RESULT._meta;
    await view.fireGlobals();
    expect(view.text()).toContain("Ship the first version.");
    expect(view.toolCalls).toHaveLength(1);
  });
});

describe("what a result view trusts", () => {
  it("shows the empty state for an answer its component does not know", async () => {
    const view = await showView(<PageView />, {
      result: {
        ...STORED_RESULT,
        _meta: {
          ...(STORED_RESULT._meta as object),
          [MCP_RESULT_VIEW_META_KEY]: { data: { title: 7 } },
        },
      },
    });
    expect(view.text()).toContain("Open the page to read it.");
    expect(view.buttons()).toEqual(["Open in Notes"]);
  });

  it("gives the answer to no other site its frame ends up on", async () => {
    const view = await showView(<PageView />, {
      pageOrigin: "https://elsewhere.example.test",
    });
    expect(view.text()).not.toContain("Ship the first version.");
    const fallback = [...view.stage.querySelectorAll("button")];
    expect(view.stage.textContent).toContain("could not load here");
    expect(fallback).toHaveLength(1);
    fallback.forEach((button) => button.click());
    await view.settle();
    expect(view.opened).toEqual([PAGE_LINK]);
  });

  it("opens nothing for a message that is not from its page", async () => {
    const view = await showView(<PageView />);
    const open = {
      type: "agentNative.resultViewPage",
      data: { kind: "open", url: "https://elsewhere.example.test/" },
    };
    await view.postToShell({ data: open, source: {}, origin: APP });
    expect(view.opened).toEqual([]);
  });

  it("holds no answer when its page is opened on its own", async () => {
    const html = renderToString(<PageView />);
    expect(html).toContain("Loading the page");
    expect(html).not.toContain("<button");

    const container = document.createElement("div");
    document.body.append(container);
    const root = createRoot(container);
    const posted = vi.spyOn(window, "postMessage");
    await act(async () => root.render(<PageView />));
    expect(container.textContent).toBe("Open the page to read it.");
    expect(container.querySelector("button")).toBeNull();
    expect(posted).not.toHaveBeenCalled();
    await act(async () => root.unmount());
    container.remove();
  });
});
