// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  MCP_RESULT_VIEW_HELLO_TYPE,
  MCP_RESULT_VIEW_META_KEY,
  MCP_RESULT_VIEW_NONCE_PARAM,
  MCP_RESULT_VIEW_READY_TYPE,
} from "../shared/mcp-result-view.js";
import { embedApp } from "./embed-app.js";
import {
  APP,
  ELSEWHERE,
  PAGE_LINK,
  runShell,
  settle,
  VIEW_HOST,
  VIEW_ROUTE,
  type ShellOptions,
} from "./result-view-shell.harness.js";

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

const LINK_BLOCK = { type: "text", text: `\n\n[Open page →](${PAGE_LINK})` };

/** What the server answers, kept whole by T3 Code, claude.ai and ChatGPT. */
const STORED_RESULT = {
  content: [{ type: "text", text: "Plan (page-1) is ready." }, LINK_BLOCK],
  _meta: {
    [MCP_RESULT_VIEW_META_KEY]: { data: PAGE },
    "agent-native/openLink": { label: "Open page", webUrl: PAGE_LINK },
  },
};

/** What the page is told once the shell has the tool's answer. */
const ANSWER = {
  status: "ready",
  data: PAGE,
  truncated: false,
  openUrl: PAGE_LINK,
  openLabel: "Open in Notes",
};

const show = (options: Partial<ShellOptions> = {}) =>
  runShell({ view: pageView, result: STORED_RESULT, ...options });

type Shell = Awaited<ReturnType<typeof show>>;

/** The one-time code the shell put in its frame's address. */
const codeOf = (view: Shell) =>
  new URLSearchParams(view.src()?.hash.slice(1)).get(
    MCP_RESULT_VIEW_NONCE_PARAM,
  );

/** The page's ready message, carrying the code it found in its address. */
const ready = (view: Shell) => ({
  type: MCP_RESULT_VIEW_READY_TYPE,
  nonce: codeOf(view),
});

/** A shell whose frame loaded the page, which connected as a page does. */
async function connected(options: Partial<ShellOptions> = {}) {
  const view = await show(options);
  await view.loadFrame();
  const port = await view.connect(ready(view));
  return { view, port };
}

const sizes = (view: Shell) => view.heights;

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("a result view's shell, in a host that frames the app's page", () => {
  it("loads the app's view route with a one-time code in its address, and asks no one to sign in", async () => {
    const view = await show();
    const src = view.src();
    expect(`${src?.origin}${src?.pathname}`).toBe(VIEW_ROUTE);
    expect(codeOf(view)).toMatch(/^[0-9a-f]{32}$/);

    const another = await show();
    expect(codeOf(another)).not.toBe(codeOf(view));

    expect(view.requests).toEqual([]);
    expect(view.toolCalls).toEqual([]);
  });

  it("greets its frame after each load, and posts it neither the answer nor the code", async () => {
    const view = await show();
    await view.loadFrame();
    await view.loadFrame();
    const hellos = view.framePosts.filter(
      ({ data }) =>
        Reflect.get(Object(data), "type") === MCP_RESULT_VIEW_HELLO_TYPE,
    );
    expect(hellos).toEqual([
      { data: { type: MCP_RESULT_VIEW_HELLO_TYPE }, targetOrigin: "*" },
      { data: { type: MCP_RESULT_VIEW_HELLO_TYPE }, targetOrigin: "*" },
    ]);
    const posted = JSON.stringify(view.framePosts);
    expect(posted).not.toContain(PAGE.body);
    expect(posted).not.toContain(String(codeOf(view)));
  });

  it("hands the answer to the page that brings its code, over the page's own port", async () => {
    const { view, port } = await connected();
    expect(port.received).toEqual([ANSWER]);
    expect(port.closed).toBe(false);
    expect(JSON.stringify(view.framePosts)).not.toContain(PAGE.body);
    expect(view.toolCalls).toEqual([]);
  });

  it.each([
    ["a page with another code", { nonce: "0".repeat(32) }, "frame"],
    ["a page with no code", { nonce: "" }, "frame"],
    ["its host", {}, "host"],
    ["a script in its own window", {}, "self"],
  ] as const)(
    "closes the port of %s and sends it nothing",
    async (_name, change, from) => {
      const view = await show();
      await view.loadFrame();
      const stranger = await view.connect(
        { ...ready(view), ...change },
        {
          from,
        },
      );
      expect(stranger.closed).toBe(true);
      expect(stranger.received).toEqual([]);

      const page = await view.connect(ready(view));
      expect(page.received).toEqual([ANSWER]);
    },
  );

  it("leaves alone a message that is not a page's ready message with a port", async () => {
    const view = await show();
    await view.loadFrame();
    const hello = await view.connect({
      type: MCP_RESULT_VIEW_HELLO_TYPE,
      nonce: codeOf(view),
    });
    expect(hello.received).toEqual([]);
    expect(hello.closed).toBe(false);
    expect(view.frame()).not.toBeNull();
    expect(view.stageText()).not.toContain("could not load here");
  });

  it.each([
    ["a sandbox that gives neither an origin", "null", "null"],
    ["a host that names origins", VIEW_HOST, APP],
  ])("hands the answer to the app's page in %s", async (_name, shell, page) => {
    const view = await show({ shellOrigin: shell });
    await view.loadFrame();
    const port = await view.connect(ready(view), { origin: page });
    expect(port.received).toEqual([ANSWER]);
  });

  it.each([
    ["another site's page", "null", ELSEWHERE],
    ["a page with no origin, where the shell has one", VIEW_HOST, "null"],
  ])(
    "gives no answer to %s, and offers the link instead",
    async (_name, shell, page) => {
      const view = await show({ shellOrigin: shell });
      await view.loadFrame();
      const port = await view.connect(ready(view), { origin: page });
      expect(port.closed).toBe(true);
      expect(port.received).toEqual([]);
      expect(view.frame()).toBeNull();
      expect(view.stageText()).toContain("could not load here");
      expect(view.stageText()).toContain("Open in Notes");
    },
  );

  it("lets its frame load the app's origin and nothing else", async () => {
    const view = await show();
    expect(view.allowedInFrame()).toEqual([APP]);
  });

  it("shows its fallback as soon as the browser blocks its frame", async () => {
    const view = await show();
    await view.violate("frame-src", "enforce");
    expect(view.frame()).toBeNull();
    expect(view.stageText()).toContain("could not load here");
  });

  it.each([
    ["only reports", "frame-src", "report"],
    ["blocks something else", "img-src", "enforce"],
  ])(
    "keeps its frame when the browser %s",
    async (_name, directive, disposition) => {
      const view = await show();
      await view.violate(directive, disposition);
      expect(view.frame()).not.toBeNull();
      expect(view.stageText()).not.toContain("could not load here");
    },
  );

  it("falls back when no page connects within 45 seconds", async () => {
    const view = await show();
    await view.loadFrame();
    await settle(43_000);
    expect(view.frame()).not.toBeNull();
    await settle(2_000);
    expect(view.frame()).toBeNull();
    expect(view.stageText()).toContain("could not load here");
  });

  it("takes a new port when its frame loads again, and nothing over the old one", async () => {
    const { view, port: first } = await connected();
    await view.loadFrame();
    expect(first.closed).toBe(true);

    const second = await view.connect(ready(view));
    expect(second.received).toEqual([ANSWER]);
    await view.sendFromPage(first, { kind: "height", height: 333 });
    expect(sizes(view)).not.toContain(333);
  });

  it("falls back when the page does not connect within 10 seconds of loading again", async () => {
    const { view } = await connected();
    await view.loadFrame();
    await settle(8_000);
    expect(view.frame()).not.toBeNull();
    await settle(2_500);
    expect(view.frame()).toBeNull();
    expect(view.stageText()).toContain("could not load here");
  });

  it("closes the page's port when the host takes the view down", async () => {
    const { view, port } = await connected();
    expect(await view.askView("ui/resource-teardown")).toMatchObject({
      result: {},
    });
    expect(port.closed).toBe(true);
  });

  it("sizes the host to the height the page reports, within the view's bounds", async () => {
    const { view, port } = await connected();
    for (const [reported, told] of [
      [333, 333],
      [2_000, 400],
      [10, 56],
    ]) {
      await view.sendFromPage(port, { kind: "height", height: reported });
      expect(sizes(view).at(-1)).toBe(told);
    }
    await view.sendFromPage(port, { kind: "height", height: "tall" });
    expect(sizes(view).at(-1)).toBe(56);
  });
});

describe("the item's link", () => {
  it.each(["mcp-apps", "chatgpt"] as const)(
    "opens in %s only while the user is clicking",
    async (host) => {
      // ChatGPT answers no MCP Apps handshake, so the shell warns and uses its bridge.
      if (host === "chatgpt")
        vi.spyOn(console, "warn").mockImplementation(() => {});
      const { view, port } = await connected({ host });
      expect(port.received).toEqual([ANSWER]);
      const open = { kind: "open", url: PAGE_LINK };

      await view.sendFromPage(port, open);
      expect(view.opened).toEqual([]);

      await view.sendFromPage(port, open, { active: true });
      expect(view.opened).toEqual([PAGE_LINK]);
    },
  );

  it("opens nothing but a web page", async () => {
    const { view, port } = await connected();
    await view.sendFromPage(
      port,
      { kind: "open", url: "javascript:alert(1)" },
      { active: true },
    );
    expect(view.opened).toEqual([]);
  });

  it.each([
    ["a script's click", { trusted: false, active: true }],
    ["a click its host saw no user make", { trusted: true, active: false }],
  ])("opens nothing from the fallback for %s", async (_name, click) => {
    const view = await show();
    await view.violate("frame-src", "enforce");
    await view.clickFallback(click);
    expect(view.opened).toEqual([]);

    await view.clickFallback();
    expect(view.opened).toEqual([PAGE_LINK]);
  });

  it("keeps a label with markup as the label, and the shell's script whole", async () => {
    const openLabel =
      'Open </script><script>window.taken = true</script> in "Notes"';
    const { port } = await connected({
      view: embedApp({
        source: "result",
        openLabel,
        route: "/view/page",
        data: ({ result }) => result,
      }),
    });
    expect(port.received).toEqual([{ ...ANSWER, openLabel }]);
  });
});

describe("a result with no answer in it", () => {
  /** Claude Desktop hands a view only `content` and `isError`. */
  const CONTENT_ONLY = { content: STORED_RESULT.content };

  it("reads the answer again through the host, with what the call named", async () => {
    const { view, port } = await connected({
      result: CONTENT_ONLY,
      input: { id: "page-1" },
      callTool: async () => ({
        content: [{ type: "text", text: JSON.stringify(PAGE) }],
      }),
    });
    expect(view.toolCalls).toEqual([
      { name: "get-page", arguments: { id: "page-1" } },
    ]);
    expect(port.received).toEqual([ANSWER]);
  });

  it("shows the link alone when the read fails too", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { port } = await connected({ result: CONTENT_ONLY });
    expect(port.received).toEqual([
      {
        status: "empty",
        truncated: false,
        openUrl: PAGE_LINK,
        openLabel: ANSWER.openLabel,
      },
    ]);
  });
});

describe("in Claude, which runs the page in the shell's own window", () => {
  const CLAUDE = "notes.claudemcpcontent.com";
  const PAGE_HTML = `<!doctype html><html><head><title>Page</title></head><body><main id="piece">The app's own page</main></body></html>`;

  it("mounts the app's page in its window and hands it the answer there", async () => {
    const view = await show({
      hostname: CLAUDE,
      page: { url: VIEW_ROUTE, html: PAGE_HTML },
    });
    expect(view.frame()).toBeNull();
    expect(view.requests).toEqual([VIEW_ROUTE]);
    expect(view.shell.querySelector("#piece")?.textContent).toBe(
      "The app's own page",
    );

    const fromHost = await view.connect(
      { type: MCP_RESULT_VIEW_READY_TYPE, nonce: "" },
      { from: "host" },
    );
    expect(fromHost.closed).toBe(true);

    const port = await view.connect(
      { type: MCP_RESULT_VIEW_READY_TYPE, nonce: "" },
      { from: "self", origin: `https://${CLAUDE}` },
    );
    expect(port.received).toEqual([ANSWER]);
    expect(view.toolCalls).toEqual([]);

    await view.sendFromPage(port, { kind: "open", url: PAGE_LINK });
    expect(view.opened).toEqual([]);
    await view.sendFromPage(
      port,
      { kind: "open", url: PAGE_LINK },
      {
        active: true,
      },
    );
    expect(view.opened).toEqual([PAGE_LINK]);
  });

  it("runs no page a redirect took to another origin", async () => {
    const view = await show({
      hostname: CLAUDE,
      page: { url: `${ELSEWHERE}/view/page`, html: PAGE_HTML },
    });
    expect(view.shell.querySelector("#piece")).toBeNull();
    expect(view.stageText()).toContain("could not load here");

    const port = await view.connect(
      { type: MCP_RESULT_VIEW_READY_TYPE, nonce: "" },
      { from: "self" },
    );
    expect(port.closed).toBe(true);
    expect(port.received).toEqual([]);

    await view.clickFallback();
    expect(view.opened).toEqual([PAGE_LINK]);
  });
});

describe("the shell's own look", () => {
  /** The shell's styles and markup in this document, without its script. */
  function drawShell(view: typeof pageView) {
    if (typeof view.html !== "function") throw new Error("No shell.");
    const parsed = new DOMParser().parseFromString(
      view.html({ actionName: "create-page", requestOrigin: APP }),
      "text/html",
    );
    const markup = parsed.querySelector(".shell");
    if (!markup) throw new Error("The shell has no markup.");
    document.head.replaceChildren(
      ...[...parsed.querySelectorAll("style")].map((style) =>
        document.importNode(style, true),
      ),
    );
    document.body.replaceChildren(document.importNode(markup, true));
    const bar = document.querySelector(".bar");
    if (!bar) throw new Error("The shell has no bar.");
    return getComputedStyle(bar).display;
  }

  afterEach(() => {
    document.head.replaceChildren();
    document.body.replaceChildren();
  });

  it("shows the page alone, without the title bar that holds a second open button", () => {
    expect(drawShell(embedApp({ title: "Page" }))).not.toBe("none");
    expect(drawShell(pageView)).toBe("none");
  });
});
