import { DOMParser, parseHTML } from "linkedom";
import { vi } from "vitest";

import type { ActionMcpAppResourceConfig } from "../action.js";

/** The app whose view route the shell loads, mounted at `/notes`. */
export const APP = "https://notes.example.test";
export const VIEW_ROUTE = `${APP}/notes/view/page`;
export const PAGE_LINK = `${APP}/_agent-native/open?app=notes&view=page&pageId=page-1`;
/** Where a host such as Claude or ChatGPT serves the shell itself. */
export const VIEW_HOST = "https://view-host.example.test";
export const ELSEWHERE = "https://elsewhere.example.test";

type ToolResult = Record<string, unknown>;

/** A message the shell sent its host: a request, a notification or a reply. */
export interface HostMessage {
  jsonrpc?: string;
  id?: number;
  method?: string;
  params?: Record<string, unknown>;
  result?: unknown;
  error?: unknown;
}

/** One message the shell posted to its frame's window. */
export interface FramePost {
  data: unknown;
  targetOrigin: string;
}

export interface ShellOptions {
  view: ActionMcpAppResourceConfig;
  host?: "mcp-apps" | "chatgpt";
  result?: ToolResult;
  input?: Record<string, unknown>;
  callTool?: (name: string, args: unknown) => Promise<ToolResult>;
  /** `window.origin` of the shell: `"null"` where the host sandboxes it. */
  shellOrigin?: string;
  /** The shell's own host name. Claude serves it on `*.claudemcpcontent.com`. */
  hostname?: string;
  /**
   * What a fetch of the view route ends on, after any redirect, for a host
   * whose shell mounts the page in its own window.
   */
  page?: { url: string; html: string };
}

/** Where a page's ready message comes from. */
type Sender = "frame" | "self" | "host";

/**
 * The channel a page brings the shell. The spec holds both ends: it reads what
 * the shell sends the page, and sends what a page would.
 */
export class PagePort {
  readonly received: unknown[] = [];
  closed = false;
  /** The end the page hands the shell, which uses no other part of it. */
  readonly end = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    postMessage: (data: unknown) => {
      if (!this.closed) this.received.push(structuredClone(data));
    },
    close: () => {
      this.closed = true;
    },
  };

  /** Sends the shell a request, which a closed channel never delivers. */
  send(request: unknown): void {
    if (!this.closed) this.end.onmessage?.({ data: structuredClone(request) });
  }
}

/** Runs timers for a while, 1.2 seconds unless told: the specs fake them. */
export async function settle(ms = 1_200): Promise<void> {
  for (let passed = 0; passed < ms; passed += 100) {
    await vi.advanceTimersByTimeAsync(100);
  }
}

/** The origins a document's own policy lets its frames load. */
function frameSources(page: Document): string[] {
  return [
    ...page.querySelectorAll('meta[http-equiv="Content-Security-Policy"]'),
  ]
    .map((policy) => policy.getAttribute("content") ?? "")
    .flatMap((policy) => /^frame-src (.+)$/.exec(policy)?.[1]?.split(" ") ?? [])
    .map((source) => new URL(source).origin);
}

/**
 * Runs a resource's real shell against a fake host: an MCP Apps host such as
 * T3 Code or claude.ai, or ChatGPT's `window.openai`. The shell's frame window
 * is a stand-in, so the spec plays the page: it posts the page's ready
 * message and holds the channel the page would bring. Fake timers must be on.
 */
export async function runShell({
  view,
  host = "mcp-apps",
  result = {},
  input = {},
  callTool = async () => {
    throw new Error("This thread's agent is stopped.");
  },
  shellOrigin = "null",
  hostname = "view-host.example.test",
  page,
}: ShellOptions) {
  if (typeof view.html !== "function") throw new Error("No shell.");
  const { document: shell, Event: ShellEvent } = parseHTML(
    view.html({
      actionName: "create-page",
      appId: "notes",
      requestOrigin: APP,
      basePath: "/notes",
    }),
  );
  // A browser resolves the document's URLs against its `<base>`, which the
  // shell sets to the page's address before it mounts the page.
  Object.defineProperty(shell, "baseURI", {
    configurable: true,
    get: () => {
      const base = shell.querySelector("base");
      const href: unknown = base ? Reflect.get(base, "href") : undefined;
      return typeof href === "string" ? href : `https://${hostname}/`;
    },
  });
  const script = shell.querySelector("script")?.textContent ?? "";
  const listeners = new Map<string, Set<(event: unknown) => void>>();
  const toShell = (type: string, event: Record<string, unknown> = {}) =>
    setTimeout(() => {
      for (const listener of listeners.get(type) ?? []) listener(event);
    }, 0);

  const toolCalls: Array<{ name: string; arguments: unknown }> = [];
  const hostMessages: HostMessage[] = [];
  const opened: string[] = [];
  const heights: number[] = [];
  const framePosts: FramePost[] = [];
  const requests: string[] = [];
  let userIsActive = false;
  const called = (name: string, args: unknown) => {
    toolCalls.push({ name, arguments: args });
    return callTool(name, args);
  };

  const frameWindow = {
    postMessage: (data: unknown, targetOrigin: string) => {
      framePosts.push({ data: structuredClone(data), targetOrigin });
    },
  };
  let allowedInFrame: string[] = [];
  const createElement = shell.createElement.bind(shell);
  shell.createElement = ((tag: string) => {
    const element = createElement(tag);
    if (tag === "iframe") {
      allowedInFrame = frameSources(shell);
      Object.defineProperty(element, "contentWindow", { value: frameWindow });
    }
    return element;
  }) as typeof shell.createElement;

  const hostWindow = {
    postMessage: (message: HostMessage) => {
      if (host === "chatgpt") return;
      hostMessages.push(message);
      const reply = (data: Record<string, unknown>) =>
        toShell("message", {
          source: hostWindow,
          data: { jsonrpc: "2.0", ...data },
        });
      const { id, method, params = {} } = message;
      if (method === "ui/initialize") {
        reply({ id, result: { hostContext: { displayMode: "inline" } } });
        reply({
          method: "ui/notifications/tool-input",
          params: { arguments: input },
        });
        reply({ method: "ui/notifications/tool-result", params: result });
      } else if (method === "tools/call") {
        called(String(params["name"]), params["arguments"]).then(
          (answer) => reply({ id, result: answer }),
          (error: Error) =>
            reply({ id, error: { code: -32000, message: error.message } }),
        );
      } else if (method === "ui/open-link") {
        opened.push(String(params["url"]));
        reply({ id, result: {} });
      } else if (method === "ui/notifications/size-changed") {
        heights.push(Number(params["height"]));
      }
    },
  };
  const openai = {
    toolInput: input,
    toolOutput: result["structuredContent"] ?? null,
    toolResponseMetadata: result["_meta"] ?? null,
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
  const shellWindow = {
    ...(host === "chatgpt" ? { openai } : {}),
    parent: hostWindow,
    origin: shellOrigin,
    location: {
      href: `https://${hostname}/`,
      hostname,
      pathname: "/",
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
  const fetchFromShell = async (input: unknown) => {
    const url = String(input);
    requests.push(url);
    if (page && url === VIEW_ROUTE) {
      return {
        ok: true,
        status: 200,
        url: page.url,
        headers: new Headers({ "content-type": "text/html" }),
        text: async () => page.html,
      };
    }
    return { ok: true, status: 204, url, headers: new Headers() };
  };
  new Function(
    "window",
    "document",
    "navigator",
    "fetch",
    "setTimeout",
    "clearTimeout",
    "requestAnimationFrame",
    "DOMParser",
    "XMLHttpRequest",
    "EventSource",
    script,
  )(
    shellWindow,
    shell,
    {
      userAgent: "Fake host",
      userActivation: {
        get isActive() {
          return userIsActive;
        },
      },
    },
    fetchFromShell,
    setTimeout,
    clearTimeout,
    (run: () => void) => setTimeout(run, 0),
    DOMParser,
    undefined,
    undefined,
  );
  await settle();

  // In Claude the page takes the shell's place, so look the stage up each time.
  const stage = () => shell.querySelector("[data-stage]");
  const frame = () => stage()?.querySelector("iframe") ?? null;
  const senders: Record<Sender, unknown> = {
    frame: frameWindow,
    self: shellWindow,
    host: hostWindow,
  };
  let nextRequestId = 900;

  return {
    shell,
    toolCalls,
    hostMessages,
    opened,
    heights,
    framePosts,
    requests,
    frame,
    /** The address the shell gave its frame, code included. */
    src: () => {
      const src = frame()?.getAttribute("src");
      return src ? new URL(src) : null;
    },
    /** The origins the shell's own policy let its frame load when it made it. */
    allowedInFrame: () => allowedInFrame,
    stageText: () => stage()?.textContent ?? "",
    /** The frame loaded a document: the page, or one that took its place. */
    loadFrame: async () => {
      frame()?.dispatchEvent(new ShellEvent("load"));
      await settle();
    },
    /** Posts a page's ready message with a new channel, as a page does. */
    connect: async (
      data: unknown,
      {
        from = "frame",
        origin = "null",
      }: { from?: Sender; origin?: string } = {},
    ) => {
      const port = new PagePort();
      toShell("message", {
        data,
        source: senders[from],
        origin,
        ports: [port.end],
      });
      await settle();
      return port;
    },
    /** Asks the shell as its host does, and returns its reply. */
    askView: async (method: string) => {
      const id = nextRequestId++;
      toShell("message", {
        source: hostWindow,
        data: { jsonrpc: "2.0", id, method, params: {} },
      });
      await settle();
      return hostMessages.find((message) => message.id === id);
    },
    /** The browser reports that it stopped something the policy forbids. */
    violate: async (effectiveDirective: string, disposition: string) => {
      shell.dispatchEvent(
        Object.assign(new ShellEvent("securitypolicyviolation"), {
          effectiveDirective,
          disposition,
        }),
      );
      await settle();
    },
    /** Clicks the button the shell draws when its page could not load. */
    clickFallback: async ({ trusted = true, active = true } = {}) => {
      const buttons = [...(stage()?.querySelectorAll("button") ?? [])];
      if (buttons.length !== 1) throw new Error("The fallback has no button.");
      userIsActive = active;
      for (const button of buttons) {
        const click = new ShellEvent("click", { bubbles: true });
        Object.defineProperty(click, "isTrusted", { value: trusted });
        button.dispatchEvent(click);
      }
      await settle();
      userIsActive = false;
    },
    /** Sends a page's request while the user is clicking, or not. */
    sendFromPage: async (
      port: PagePort,
      request: unknown,
      { active = false } = {},
    ) => {
      userIsActive = active;
      port.send(request);
      await settle();
      userIsActive = false;
    },
  };
}
