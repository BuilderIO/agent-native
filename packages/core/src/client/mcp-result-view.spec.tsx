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
import { RESULT_VIEW_DATA_MAX_CHARS } from "../shared/mcp-result-view-fit.js";
import {
  MCP_RESULT_VIEW_META_KEY,
  MCP_RESULT_VIEW_READY_TYPE,
  type McpResultViewState,
} from "../shared/mcp-result-view.js";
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
  | { method?: undefined; id: number; result?: unknown; error?: unknown }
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
  /** ChatGPT's metadata, set this long after the tool's output. */
  lateMetadata?: { afterMs: number; value: unknown };
  pageOrigin?: string;
}

const resizes = new Set<() => void>();

/** Runs timers and message ports for a while, 1.2 seconds unless told. */
const settle = (ms = 1_200) =>
  act(async () => {
    for (let passed = 0; passed < ms; passed += 100) {
      await vi.advanceTimersByTimeAsync(100);
    }
  });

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
    lateMetadata,
    pageOrigin = "null",
  }: HostOptions = {},
) {
  if (typeof view.html !== "function") throw new Error("No shell.");
  const { document: shell, Event: ShellEvent } = parseHTML(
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

  const replies: unknown[] = [];
  let pageInFrame = true;
  let userIsActive = false;
  const framePosts: unknown[] = [];
  const frameWindow = {
    postMessage: (data: unknown, targetOrigin: string) => {
      if (targetOrigin !== "*" && targetOrigin !== pageOrigin) return;
      framePosts.push(data);
      if (!pageInFrame) return;
      setTimeout(() => {
        const event = new MessageEvent("message", { data });
        Object.defineProperty(event, "source", { value: shellWindow });
        window.dispatchEvent(event);
      }, 0);
    },
  };
  const shellWindow = {
    postMessage: (
      data: unknown,
      targetOrigin: string,
      ports: MessagePort[] = [],
    ) => {
      if (targetOrigin !== "*") return;
      const origin = pageOrigin;
      toShell("message", { data, source: frameWindow, origin, ports });
    },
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
      } else if (message.method === undefined) {
        replies.push(message);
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
  if (lateMetadata) {
    setTimeout(() => {
      openai.toolResponseMetadata = lateMetadata.value;
      toShell("openai:set_globals");
    }, lateMetadata.afterMs);
  }
  const userActivation = {
    get isActive() {
      return userIsActive;
    },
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
    { userAgent: "Fake host", userActivation },
    request,
    setTimeout,
    clearTimeout,
    (run: () => void) => setTimeout(run, 0),
  );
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
  const loaded = async () => {
    frame()?.dispatchEvent(new ShellEvent("load"));
    await settle();
  };
  const src = frame()?.getAttribute("src");
  if (src) {
    window.location.hash = new URL(src).hash;
    await act(async () => root.render(page));
    await loaded();
  }
  onTestFinished(async () => {
    await act(async () => root.unmount());
    container.remove();
    window.location.hash = "";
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
    replies,
    framePosts,
    frameWindow,
    stage,
    src: () => frame()?.getAttribute("src")?.split("#")[0],
    text: () => container.textContent,
    buttons: () => buttons().map((button) => button.textContent),
    click: async (selector: string, { asUser = true } = {}) => {
      const target = container.querySelector<HTMLElement>(selector);
      if (!target) throw new Error(`The view has no ${selector}.`);
      const click = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
      });
      userIsActive = asUser;
      await act(async () => target.dispatchEvent(click));
      await settle();
      userIsActive = false;
      return click;
    },
    /** The frame loads again, with this page or with one the shell never sent. */
    reloadFrame: async (page: "same" | "other") => {
      pageInFrame = page === "same";
      await loaded();
    },
    askView: async (method: string) => {
      const id = 900 + replies.length;
      toShell("message", {
        source: hostWindow,
        data: { jsonrpc: "2.0", id, method, params: {} },
      });
      await settle();
      return replies.at(-1);
    },
    postToShell: async (event: Record<string, unknown>) => {
      toShell("message", event);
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
      expect(view.src()).toBe(`${APP}/notes/view/page`);
      expect(view.toolCalls).toEqual([]);
      expect(view.request).not.toHaveBeenCalled();
      expect(view.framePosts).not.toEqual([]);
      expect(JSON.stringify(view.framePosts)).not.toContain("first version");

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
    expect(view.src()).toBe(`${APP}/notes/view/signups`);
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

  it("cuts an answer read again as the server cuts the first one", async () => {
    const line = "A line of a very long page. ";
    const body = line.repeat(7_200);
    const view = await showView(<PageView />, {
      result: CONTENT_ONLY_RESULT,
      callTool: async () => ({
        content: [{ type: "text", text: JSON.stringify({ ...PAGE, body }) }],
      }),
    });
    const drawn = (view.text().split(line).length - 1) * line.length;
    expect(drawn).toBeLessThan(RESULT_VIEW_DATA_MAX_CHARS);
    expect(drawn).toBeGreaterThan(RESULT_VIEW_DATA_MAX_CHARS - 1_000);
    expect(view.text()).toContain("The rest is in Notes.");
  });

  it.each([
    ["text longer than an id", { id: "x".repeat(2_001) }],
    ["empty text", { id: "" }],
    ["a number that is not finite", { id: Number.POSITIVE_INFINITY }],
    ["an object", { id: { $ne: null } }],
  ])("never sends %s to the read tool", async (_name, input) => {
    const view = await showView(<PageView />, {
      result: CONTENT_ONLY_RESULT,
      input,
      callTool: async () => PAGE_READ,
    });
    expect(view.toolCalls).toEqual([
      { name: "get-page", arguments: { id: "page-1" } },
    ]);
  });

  it("finds the web page behind a link made for the desktop app", async () => {
    const view = await showView(<PageView />, {
      result: {
        content: [
          { type: "text", text: "Plan (page-1) is ready." },
          {
            type: "text",
            text: "\n\n[Open page →](agentnative://open?app=notes&view=page&pageId=page-1)",
          },
        ],
      },
      callTool: async () => PAGE_READ,
    });
    expect(view.toolCalls).toEqual([
      { name: "get-page", arguments: { id: "page-1" } },
    ]);
    expect(view.buttons()).toEqual(["Open in Notes"]);
    await view.click("button");
    expect(view.opened).toEqual([
      `${APP}/notes/_agent-native/open?app=notes&view=page&pageId=page-1`,
    ]);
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

  it("waits for ChatGPT's metadata before it reads anything", async () => {
    const view = await showView(<PageView />, {
      host: "chatgpt",
      result: { structuredContent: { id: "page-1", url: PAGE_LINK } },
      input: { id: "page-1" },
      lateMetadata: { afterMs: 600, value: STORED_RESULT._meta },
    });
    expect(view.text()).toContain("Ship the first version.");
    expect(view.toolCalls).toEqual([]);
  });

  it.each([
    ["never comes", undefined],
    ["comes with no answer", { afterMs: 600, value: {} }],
  ])("reads once when ChatGPT's metadata %s", async (_name, lateMetadata) => {
    const view = await showView(<PageView />, {
      host: "chatgpt",
      result: { structuredContent: { id: "page-1", url: PAGE_LINK } },
      input: { id: "page-1" },
      callTool: async () => PAGE_READ,
      ...(lateMetadata ? { lateMetadata } : {}),
    });
    await settle(3_000);
    expect(view.toolCalls).toHaveLength(1);
    expect(view.text()).toContain("Ship the first version.");
  });

  it("finds the link ChatGPT passes only in its whole-result metadata", async () => {
    const view = await showView(<PageView />, {
      host: "chatgpt",
      result: { _meta: { mcp_tool_result: CONTENT_ONLY_RESULT } },
      callTool: async () => PAGE_READ,
    });
    expect(view.toolCalls).toEqual([
      { name: "get-page", arguments: { id: "page-1" } },
    ]);
    await view.click("button");
    expect(view.opened).toEqual([PAGE_LINK]);
  });

  it("sees a failed call ChatGPT reports only in that metadata", async () => {
    const view = await showView(<PageView />, {
      host: "chatgpt",
      result: {
        _meta: {
          mcp_tool_result: {
            isError: true,
            content: [{ type: "text", text: "The page was not saved." }],
          },
        },
      },
      input: { id: "page-7" },
    });
    expect(view.toolCalls).toEqual([]);
    expect(view.text()).toBe("Open the page to read it.");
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
    await settle();
    expect(view.opened).toEqual([PAGE_LINK]);
  });

  it("connects again when its own page reloads in the frame", async () => {
    const view = await showView(<PageView />);
    await view.reloadFrame("same");
    await settle(12_000);
    expect(view.text()).toContain("Ship the first version.");
    await view.click("button");
    expect(view.opened).toEqual([PAGE_LINK]);
  });

  it("drops a frame that moved to a page it did not load", async () => {
    const view = await showView(<PageView />);
    await view.reloadFrame("other");

    const { port1, port2 } = new MessageChannel();
    const heard = vi.fn();
    port1.onmessage = heard;
    await view.postToShell({
      data: { type: MCP_RESULT_VIEW_READY_TYPE, nonce: "" },
      source: view.frameWindow,
      origin: "null",
      ports: [port2],
    });
    port1.postMessage({ kind: "open", url: "https://elsewhere.example.test/" });
    await view.click("button");
    expect(heard).not.toHaveBeenCalled();
    expect(view.opened).toEqual([]);
    port1.close();

    await settle(10_000);
    expect(view.stage.querySelector("iframe")).toBeNull();
    expect(view.stage.textContent).toContain("could not load here");
  });

  it("opens nothing for a page the user did not click", async () => {
    const view = await showView(<PageView />);
    await view.click("button", { asUser: false });
    await view.click('a[href^="https://docs"]', { asUser: false });
    expect(view.opened).toEqual([]);
    await view.click("button");
    expect(view.opened).toEqual([PAGE_LINK]);
  });

  it.each(["tools/list", "tools/call"])(
    "offers its host no tools to call: %s",
    async (method) => {
      const view = await showView(<PageView />);
      expect(await view.askView(method)).toMatchObject({
        error: { code: -32601 },
      });
    },
  );

  it("ignores a message that is not a whole answer", async () => {
    const ports: MessagePort[] = [];
    const { parent } = window;
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: {
        postMessage: (_ready: unknown, _origin: string, sent: MessagePort[]) =>
          ports.push(...sent),
      },
    });
    window.location.hash = "agent-native-result-view=nonce";
    const container = document.createElement("div");
    const root = createRoot(container);
    onTestFinished(async () => {
      await act(async () => root.unmount());
      window.location.hash = "";
      Object.defineProperty(window, "parent", {
        configurable: true,
        value: parent,
      });
    });
    await act(async () => root.render(<PageView />));
    expect(ports).toHaveLength(1);

    const whole: McpResultViewState = {
      status: "ready",
      data: PAGE,
      truncated: false,
      openUrl: PAGE_LINK,
      openLabel: "Open in Notes",
    };
    const { data: _data, ...withoutData } = whole;
    for (const message of [
      undefined,
      null,
      "ready",
      {},
      withoutData,
      { ...whole, status: "done" },
      { ...whole, truncated: "no" },
      { ...whole, openUrl: undefined },
      { ...whole, openLabel: 7 },
    ]) {
      for (const port of ports) port.postMessage(message);
    }
    await settle();
    expect(container.textContent).toBe("Loading the page");

    for (const port of ports) port.postMessage(whole);
    await settle();
    expect(container.textContent).toContain("Ship the first version.");
  });

  it("holds no answer in a frame of another site", async () => {
    vi.resetModules();
    const fresh = await import("./mcp-result-view.js");
    const posted = vi.fn();
    const { parent } = window;
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: { postMessage: posted },
    });
    const container = document.createElement("div");
    const root = createRoot(container);
    await act(async () =>
      root.render(
        <fresh.McpResultView
          parse={parsePage}
          openButton={AppButton}
          empty={<p>Open the page to read it.</p>}
        >
          {({ data }) => <h1>{data.title}</h1>}
        </fresh.McpResultView>,
      ),
    );
    expect(container.textContent).toBe("Open the page to read it.");
    expect(posted).not.toHaveBeenCalled();
    await act(async () => root.unmount());
    Object.defineProperty(window, "parent", {
      configurable: true,
      value: parent,
    });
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
