import * as NodeAssert from "node:assert/strict";
import * as NodeFSP from "node:fs/promises";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeTest from "node:test";
import * as NodeVM from "node:vm";

import {
  BROWSER_TOOLS_ROOT,
  CHROMIUM_BROWSER_TOOLS_ID,
  ZEN_EXTENSION_ID,
  buildChromiumManifest,
  stageBrowserToolsExtension,
} from "../scripts/build.ts";
import { required } from "../scripts/required.ts";

NodeTest.test(
  "stages deterministic Firefox and Chromium MV3 bundles cleanly",
  async () => {
    const tmp = await NodeFSP.mkdtemp(
      NodePath.join(NodeOS.tmpdir(), "browser-tools-test-"),
    );
    try {
      const ffDir = NodePath.join(tmp, "firefox");
      const crDir = NodePath.join(tmp, "chromium");
      await stageBrowserToolsExtension({ target: "firefox", outDir: ffDir });
      await stageBrowserToolsExtension({
        target: "chromium",
        outDir: crDir,
        enabledConfig: { commandCenter: true, ask: true, redesign: false },
      });

      const ffManifest = JSON.parse(
        await NodeFSP.readFile(NodePath.join(ffDir, "manifest.json"), "utf8"),
      );
      NodeAssert.equal(ffManifest.manifest_version, 3);
      NodeAssert.equal(
        ffManifest.browser_specific_settings.gecko.id,
        ZEN_EXTENSION_ID,
      );
      NodeAssert.equal(ffManifest.sidebar_action.default_panel, "panel.html");
      NodeAssert.deepEqual(ffManifest.optional_permissions, ["history"]);
      NodeAssert.ok(await NodeFSP.stat(NodePath.join(ffDir, "panel.html")));
      NodeAssert.ok(await NodeFSP.stat(NodePath.join(ffDir, "lasso.js")));
      NodeAssert.ok(
        await NodeFSP.stat(NodePath.join(ffDir, "redesign-content.js")),
      );
      NodeAssert.ok(
        await NodeFSP.stat(NodePath.join(ffDir, "icons", "icon-128.png")),
      );

      const crManifest = await buildChromiumManifest();
      NodeAssert.equal(crManifest.manifest_version, 3);
      NodeAssert.equal("sidebar_action" in crManifest, false);
      NodeAssert.equal("browser_specific_settings" in crManifest, false);
      NodeAssert.deepEqual(crManifest.background, {
        service_worker: "background.js",
      });
      NodeAssert.match(CHROMIUM_BROWSER_TOOLS_ID, /^[a-p]{32}$/);

      const crPopup = await NodeFSP.readFile(
        NodePath.join(crDir, "popup.html"),
        "utf8",
      );
      NodeAssert.equal(crPopup.includes("tab-tools.js"), false);
      for (const permission of ["alarms", "sessions"]) {
        NodeAssert.ok(ffManifest.permissions.includes(permission));
        NodeAssert.ok(
          !(crManifest.permissions as string[]).includes(permission),
        );
      }
      for (const script of ffManifest.background.scripts) {
        NodeAssert.ok(await NodeFSP.stat(NodePath.join(ffDir, script)));
      }
      NodeAssert.equal(crPopup.includes("little.js"), false);
      NodeAssert.equal(crPopup.includes("organize.js"), false);
      NodeAssert.equal(crPopup.includes("lasso.js"), false);
      NodeAssert.equal(crPopup.includes("ask.js"), true);
      NodeAssert.equal(crPopup.includes("enabled-mods.js"), true);
      NodeAssert.ok(
        await NodeFSP.stat(NodePath.join(crDir, "redesign-content.js")),
      );
    } finally {
      await NodeFSP.rm(tmp, { recursive: true, force: true });
    }
  },
);

NodeTest.test(
  "registers all browserTools modules without colliding globals",
  async () => {
    const ctx: Record<string, unknown> = {
      URL,
      Date,
      Set,
      Map,
      Array,
      Object,
      String,
      Number,
      Boolean,
      Promise,
      Math,
      JSON,
      RegExp,
      Error,
      console,
      document: { createElement: () => ({}) },
    };
    ctx.globalThis = ctx;
    ctx.window = ctx;
    NodeVM.createContext(ctx);
    for (const file of [
      "init.js",
      "ask.js",
      "lasso.js",
      "redesign.js",
      "little.js",
      "organize.js",
      "tab-tools.js",
    ]) {
      // source-read-ok: The test executes this extension script in an isolated browser VM.
      const src = await NodeFSP.readFile(
        NodePath.join(BROWSER_TOOLS_ROOT, file),
        "utf8",
      );
      NodeVM.runInContext(src, ctx, { filename: file });
    }
    const tools = ctx.browserTools as Record<string, unknown>;
    for (const key of [
      "ask",
      "lasso",
      "handle",
      "redesign",
      "little",
      "cleanup",
      "history",
      "snooze",
      "linkScrolling",
    ]) {
      NodeAssert.equal(
        typeof tools[key],
        "function",
        `Expected globalThis.browserTools.${key} function`,
      );
    }
  },
);

NodeTest.test(
  "background.js enforces in-memory review handoff and handles Firefox stripped fragment",
  async () => {
    // source-read-ok: The test executes this extension script in an isolated browser VM.
    const src = await NodeFSP.readFile(
      NodePath.join(BROWSER_TOOLS_ROOT, "background.js"),
      "utf8",
    );
    let onMessage: ((msg: unknown, sender: unknown) => unknown) | undefined;
    let sidebarPanel: string | null = null;
    let nextTabId = 100;
    const updatedTabs: Array<{ id: number; props: Record<string, unknown> }> =
      [];

    const ext = {
      runtime: {
        id: "zen-tools@agent-native.com",
        getURL: (p: string) => `moz-extension://test-uuid/${p}`,
        onMessage: {
          addListener: (fn: (msg: unknown, sender: unknown) => unknown) => {
            onMessage = fn;
          },
        },
      },
      sidebarAction: {
        setPanel: async ({ panel }: { panel: string }) => {
          sidebarPanel = panel;
        },
      },
      tabs: {
        create: async () => ({ id: ++nextTabId }),
        update: async (id: number, props: Record<string, unknown>) => {
          updatedTabs.push({ id, props });
          return { id };
        },
        onRemoved: { addListener: () => {} },
      },
    };

    const ctx: Record<string, unknown> = {
      browser: ext,
      Map,
      Promise,
      setTimeout: () => 1,
      URL,
      String,
      RegExp,
    };
    ctx.globalThis = ctx;
    NodeVM.runInNewContext(src, ctx, { filename: "background.js" });

    NodeAssert.equal(sidebarPanel, "https://labs.agent-native.com/");
    NodeAssert.ok(onMessage);

    // Reject incognito or non-http senders
    NodeAssert.equal(
      required(onMessage)(
        { type: "review-selection", text: "secret" },
        {
          id: ext.runtime.id,
          tab: { id: 1, incognito: true },
          frameId: 0,
          url: "https://example.com",
        },
      ),
      undefined,
    );

    // Accept valid review-selection and allow take-selection even when Firefox strips #review fragment
    const ok = await required(onMessage)(
      { type: "review-selection", text: "Selected passage to review" },
      {
        id: ext.runtime.id,
        tab: { id: 2, incognito: false, windowId: 1 },
        frameId: 0,
        url: "https://example.com/article",
      },
    );
    NodeAssert.equal(ok, true);
    NodeAssert.equal(updatedTabs.length, 1);
    const reviewTabId = required(updatedTabs[0]).id;

    const taken = await required(onMessage)(
      { type: "take-selection" },
      {
        id: ext.runtime.id,
        tab: { id: reviewTabId },
        frameId: 0,
        url: "moz-extension://test-uuid/popup.html",
      },
    );
    NodeAssert.equal(taken, "Selected passage to review");

    // Single-use: second take-selection returns null
    const takenAgain = await required(onMessage)(
      { type: "take-selection" },
      {
        id: ext.runtime.id,
        tab: { id: reviewTabId },
        frameId: 0,
        url: "moz-extension://test-uuid/popup.html",
      },
    );
    NodeAssert.equal(takenAgain, null);
  },
);

NodeTest.test(
  "ask.js excludes incognito tabs in mixed windows and guards against navigation during permission prompt",
  async () => {
    // source-read-ok: The test executes this extension script in an isolated browser VM.
    const askSrc = await NodeFSP.readFile(
      NodePath.join(BROWSER_TOOLS_ROOT, "ask.js"),
      "utf8",
    );
    // source-read-ok: The test executes this extension script in an isolated browser VM.
    const initSrc = await NodeFSP.readFile(
      NodePath.join(BROWSER_TOOLS_ROOT, "init.js"),
      "utf8",
    );
    class Node {
      tagName: string;
      textContent = "";
      className = "";
      type = "";
      value = "";
      placeholder = "";
      checked = false;
      disabled = false;
      style: Record<string, string> = {};
      attrs = new Map<string, string>();
      children: Node[] = [];
      listeners = new Map<string, Array<(e?: unknown) => unknown>>();
      constructor(tag: string) {
        this.tagName = tag.toUpperCase();
      }
      focus() {
        doc.active = this;
      }
      get isConnected() {
        return true;
      }
      setAttribute(k: string, v: string) {
        this.attrs.set(k, v);
      }
      append(...ns: Node[]) {
        this.children.push(...ns);
      }
      appendChild(n: Node) {
        this.children.push(n);
        return n;
      }
      replaceChildren(...ns: Node[]) {
        this.children = [...ns];
      }
      addEventListener(k: string, fn: (e?: unknown) => unknown) {
        const arr = this.listeners.get(k) ?? [];
        arr.push(fn);
        this.listeners.set(k, arr);
      }
      findAll(pred: (n: Node) => boolean): Node[] {
        const out: Node[] = [];
        const walk = (n: Node) => {
          if (pred(n)) out.push(n);
          for (const c of n.children) walk(c);
        };
        walk(this);
        return out;
      }
      async click() {
        for (const fn of this.listeners.get("click") ?? []) {
          await fn({ preventDefault() {} });
        }
      }
    }
    const doc = {
      active: null as Node | null,
      createElement: (tag: string) => new Node(tag),
    };
    const ctx: Record<string, unknown> = {
      URL,
      Date,
      Set,
      Map,
      Array,
      Object,
      String,
      Number,
      Boolean,
      Promise,
      Math,
      JSON,
      RegExp,
      Error,
      console,
      document: doc,
    };
    ctx.globalThis = ctx;
    ctx.window = ctx;
    NodeVM.createContext(ctx);
    NodeVM.runInContext(initSrc, ctx, { filename: "init.js" });
    NodeVM.runInContext(askSrc, ctx, { filename: "ask.js" });

    const root = doc.createElement("section");
    const executedArgs: unknown[][] = [];
    const tabs = [
      {
        id: 1,
        active: true,
        incognito: false,
        windowId: 1,
        index: 0,
        title: "Public Page",
        url: "https://example.com/public",
      },
      {
        id: 2,
        active: false,
        incognito: true,
        windowId: 2,
        index: 0,
        title: "Private Banking",
        url: "https://bank.example.com/secret",
      },
      {
        id: 3,
        active: false,
        incognito: false,
        windowId: 1,
        index: 1,
        title: "Personal inbox",
        url: "https://mail.example.com/",
      },
    ];
    const ask = required(
      (ctx.browserTools as Record<string, (api: unknown) => Promise<void>>).ask,
    );
    await ask({
      browser: {
        tabs: { query: async () => tabs },
        permissions: { contains: async () => true, request: async () => true },
        scripting: {
          executeScript: async ({
            func,
            args,
          }: {
            func: (...a: unknown[]) => unknown;
            args: unknown[];
          }) => {
            executedArgs.push(args);
            // Simulate tab navigating to another URL before executeScript ran
            const prevWindow = (ctx as { location?: unknown }).location;
            (ctx as { location?: unknown }).location = {
              href: "https://other.example.com/moved",
            };
            try {
              return [{ result: func(...args) }];
            } finally {
              (ctx as { location?: unknown }).location = prevWindow;
            }
          },
        },
      },
      root,
      done: () => {},
      fail: () => {},
      tab: tabs[0],
      back: () => {},
      review: () => {},
    });

    NodeAssert.equal(doc.active?.type, "text");
    for (const listener of required(doc.active).listeners.get("keydown") ??
      []) {
      listener({ key: "Enter", isComposing: true });
    }
    NodeAssert.equal(executedArgs.length, 0);

    // Private Banking tab must never be rendered in the list
    const renderedText = root
      .findAll(() => true)
      .map((n) => n.textContent)
      .join(" ");
    NodeAssert.equal(renderedText.includes("Private Banking"), false);
    NodeAssert.equal(renderedText.includes("Public Page"), true);
    NodeAssert.deepEqual(
      root.findAll((n) => n.type === "checkbox").map((n) => n.checked),
      [true, false],
    );

    // Clicking review passes expected original URL and aborts read when location.href changed
    const submit = required(
      root.findAll(
        (n) => n.tagName === "BUTTON" && n.className.includes("primary"),
      )[0],
    );
    await submit.click();
    NodeAssert.equal(executedArgs.length, 1);
    NodeAssert.equal(
      required(executedArgs[0])[1],
      "https://example.com/public",
    );

    // Allowing site access closes the popup. Reopening it keeps the question and tabs.
    const saved: Record<string, unknown> = {};
    const open = async () => {
      const popup = doc.createElement("section");
      await ask({
        browser: {
          tabs: { query: async () => tabs },
          permissions: { request: () => new Promise(() => {}) },
          storage: {
            session: {
              get: async () => ({ ...saved }),
              set: async (value: object) => void Object.assign(saved, value),
              remove: async (key: string) => void delete saved[key],
            },
          },
        },
        root: popup,
        tab: tabs[0],
        review: () => {},
      });
      const button = (text: string) =>
        required(popup.findAll((n) => n.textContent === text)[0]);
      return {
        button,
        question: required(popup.findAll((n) => n.type === "text")[0]),
        checked: popup
          .findAll((n) => n.type === "checkbox")
          .map((n) => n.checked),
      };
    };
    const first = await open();
    first.question.value = "Which page is newer?";
    await first.button("All").click();
    void first.button("Edit message").click();
    const reopened = await open();
    NodeAssert.equal(reopened.question.value, "Which page is newer?");
    NodeAssert.deepEqual(reopened.checked, [true, true]);
    NodeAssert.deepEqual(saved, {});
  },
);

NodeTest.test(
  "reading styles only apply and reset on the requested origin",
  async () => {
    // source-read-ok: The test executes this extension script in an isolated browser VM.
    const source = await NodeFSP.readFile(
      NodePath.join(BROWSER_TOOLS_ROOT, "redesign-content.js"),
      "utf8",
    );
    const origin = "https://fieldnotes.example.org";
    const context = NodeVM.createContext({ location: new URL(origin) });
    NodeVM.runInContext(source, context, { filename: "redesign-content.js" });
    const controller = context.__anRedesignController as {
      handleMessage(message: {
        type: string;
        origin: string;
        config?: { theme: string; fontScale: number };
      }): Promise<unknown> | undefined;
      getState(): { config: { theme: string; fontScale: number } };
    };
    const config = { theme: "high-contrast", fontScale: 115 };
    const apply = { type: "an-redesign:apply", origin, config };
    const clear = { type: "an-redesign:clear", origin };
    const other = origin + ":8443";
    await controller.handleMessage({ ...apply, origin: other });
    NodeAssert.equal(controller.getState().config.fontScale, 100);
    await controller.handleMessage(apply);
    await controller.handleMessage({ ...clear, origin: other });
    NodeAssert.equal(controller.getState().config.fontScale, 115);
    NodeAssert.equal(controller.getState().config.theme, "high-contrast");
    await controller.handleMessage(clear);
    NodeAssert.equal(controller.getState().config.fontScale, 100);
    NodeAssert.equal(controller.getState().config.theme, "original");
  },
);

function listener<T extends unknown[]>() {
  let run: (...args: T) => unknown;
  return {
    addListener(fn: typeof run) {
      run = fn;
    },
    fire(...args: T) {
      return Promise.resolve(run(...args));
    },
  };
}

function tabRuntime() {
  const onMessage = listener<[object, object]>();
  const runtime = {
    id: "test",
    getURL: (path: string) => "moz-extension://test/" + path,
    onMessage,
    onStartup: listener<[]>(),
    onInstalled: listener<[]>(),
  };
  const data: Record<string, unknown> = {};
  const store = {
    get: async () => data,
    set: async (obj: object) => Object.assign(data, obj),
    remove: async (key: string) => delete data[key],
  };
  const storage = { local: store, session: store };
  const popup = (message: object) =>
    onMessage.fire(message, {
      id: runtime.id,
      url: runtime.getURL("popup.html"),
    });
  return { runtime, storage, popup };
}

NodeTest.test(
  "snooze persists before close, re-arms on restart and restores the session once",
  async () => {
    const { runtime, storage, popup } = tabRuntime();
    const onAlarm = listener<[{ name: string }]>();
    const scheduled = new Set<string>();
    const restored: string[] = [];
    const tab = {
      id: 9,
      active: true,
      windowId: 8,
      url: "https://example.org/notes",
    };
    const closed: object[] = [];
    const reopened: { url: string; windowId: number }[] = [];
    let reject = true;
    const browser = {
      storage,
      runtime,
      alarms: {
        onAlarm,
        create: (name: string) => scheduled.add(name),
        clear: (name: string) => scheduled.delete(name),
      },
      windows: { getAll: async () => [{ id: 8, incognito: true }, { id: 12 }] },
      tabs: {
        get: async () => tab,
        create: async ({ url, windowId }: { url: string; windowId: number }) =>
          reopened.push({ url, windowId }),
        query: async () => [tab, { id: 10 }],
        remove: async () => {
          NodeAssert.equal(scheduled.size, 1);
          if (reject) throw new Error("Close failed");
          closed.push({ tab: { ...tab, sessionId: "workspace-tab" } });
        },
      },
      sessions: {
        getRecentlyClosed: async () => closed,
        restore: async (id: string) => restored.push(id),
      },
    };
    NodeVM.runInNewContext(
      // source-read-ok: The test executes this extension script in an isolated browser VM.
      await NodeFSP.readFile(
        NodePath.join(BROWSER_TOOLS_ROOT, "snooze.js"),
        "utf8",
      ),
      { browser, crypto, URL },
    );
    const request = {
      type: "snooze",
      tabId: 9,
      url: tab.url,
      when: Date.UTC(2099, 0, 1),
    };
    await NodeAssert.rejects(popup(request), /Close failed/);
    NodeAssert.equal(scheduled.size, 0);
    reject = false;
    await popup(request);
    const [entry] = (await popup({ type: "snoozed" })) as { id: string }[];
    scheduled.clear();
    await runtime.onStartup.fire();
    const [name] = scheduled;
    NodeAssert.ok(name);
    await Promise.all([
      onAlarm.fire({ name }),
      popup({ type: "wake", id: required(entry).id }),
    ]);
    NodeAssert.deepEqual(restored, ["workspace-tab"]);
    NodeAssert.equal(scheduled.size, 0);

    closed.length = 0;
    await popup(request);
    closed.length = 0;
    const [fallback] = scheduled;
    NodeAssert.ok(fallback);
    await onAlarm.fire({ name: fallback });
    NodeAssert.deepEqual(reopened, [{ url: tab.url, windowId: 12 }]);
  },
);

NodeTest.test(
  "linked pages relay proportions in both directions, ignore echoes and disconnect",
  async () => {
    const { runtime, storage, popup } = tabRuntime();
    const urls = ["https://example.org/a", "https://example.org/b"];
    const pages = urls.map((url, id) => {
      const receive = new Set<(message: object) => void>();
      let scrolled: (() => void) | undefined;
      const range = id === 0 ? 600 : 900;
      const root = {
        clientHeight: 100,
        scrollHeight: range + 100,
        scrollTop: id === 0 ? 300 : 0,
        scrollTo({ top }: { top: number }) {
          this.scrollTop = Math.round(top);
        },
      };
      const messages: Promise<unknown>[] = [];
      const context = {
        document: { scrollingElement: root as typeof root | null },
        window: {
          addEventListener(type: string, fn: () => void) {
            if (type === "scroll") scrolled = fn;
          },
          removeEventListener(type: string) {
            if (type === "scroll") scrolled = undefined;
          },
        },
        browser: {
          runtime: {
            onMessage: {
              addListener: receive.add.bind(receive),
              removeListener: receive.delete.bind(receive),
            },
            sendMessage(message: object) {
              const sent = runtime.onMessage.fire(message, {
                id: runtime.id,
                tab: { id },
                frameId: 0,
              });
              messages.push(sent);
              return sent;
            },
          },
        },
        requestAnimationFrame(fn: () => void) {
          fn();
        },
        cancelAnimationFrame() {},
      };
      return {
        url,
        id,
        root,
        context,
        receive,
        messages,
        scroll: () => scrolled?.(),
      };
    });
    const browser = {
      storage,
      runtime,
      tabs: {
        get: async (id: number) => pages[id],
        onRemoved: listener<[number]>(),
        sendMessage: async (id: number, message: object) =>
          required(pages[id]).receive.forEach((fn) => fn(message)),
      },
      scripting: {
        executeScript: async ({
          target,
          func,
          args,
        }: {
          target: { tabId: number };
          func: () => void;
          args: string[];
        }) => [
          {
            result: NodeVM.runInNewContext(
              "(" + func.toString() + ")",
              required(pages[target.tabId]).context,
            )(...args),
          },
        ],
      },
    };
    NodeVM.runInNewContext(
      // source-read-ok: The test executes this extension script in an isolated browser VM.
      await NodeFSP.readFile(
        NodePath.join(BROWSER_TOOLS_ROOT, "link-scrolling.js"),
        "utf8",
      ),
      { browser, crypto, URL },
    );
    await popup({ type: "link", ids: [0, 1], urls });
    const a = required(pages[0]),
      b = required(pages[1]);
    NodeAssert.equal(b.root.scrollTop, 450);
    b.scroll();
    NodeAssert.equal(b.messages.length, 0);
    b.root.scrollTop = 225;
    b.scroll();
    await Promise.all(b.messages);
    NodeAssert.equal(a.root.scrollTop, 150);
    await popup({ type: "unlink" });
    a.root.scrollTop = 500;
    a.scroll();
    NodeAssert.equal(a.messages.length, 0);
    NodeAssert.equal(b.receive.size, 0);

    await popup({ type: "link", ids: [0, 1], urls });
    await browser.tabs.onRemoved.fire(1);
    NodeAssert.equal(await popup({ type: "linked" }), undefined);
    NodeAssert.equal(a.receive.size, 0);

    b.context.document.scrollingElement = null;
    await NodeAssert.rejects(
      popup({ type: "link", ids: [0, 1], urls }),
      /Can’t link/,
    );
    NodeAssert.equal(a.receive.size, 0);
    NodeAssert.equal(await popup({ type: "linked" }), undefined);
  },
);
