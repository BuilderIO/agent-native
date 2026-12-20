import * as NodeAssert from "node:assert/strict";
import * as NodeFS from "node:fs";
import * as NodePath from "node:path";
import * as NodeTest from "node:test";
import * as NodeURL from "node:url";
import * as NodeVM from "node:vm";

import { required } from "./scripts/required.ts";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const FIXED_NOW = Date.UTC(2026, 11, 17, 16, 0, 0);
const ORGANIZE_PATH = NodePath.join(
  NodePath.dirname(NodeURL.fileURLToPath(import.meta.url)),
  "organize.js",
);
// source-read-ok: The test executes this extension script in an isolated browser VM.
const ORGANIZE_SOURCE = NodeFS.readFileSync(ORGANIZE_PATH, "utf8");

interface FakeEvent {
  type: string;
  key?: string;
  defaultPrevented: boolean;
  preventDefault(): void;
}

type FakeListener = (event: FakeEvent) => void;

class FakeElement {
  readonly tagName: string;
  readonly ownerDocument: FakeDocument;
  readonly style: Record<string, string> = {};
  readonly children: FakeElement[] = [];
  parentNode: FakeElement | null = null;
  className = "";
  type = "";
  value = "";
  placeholder = "";
  checked = false;
  disabled = false;
  private ownText = "";
  private readonly attrs = new Map<string, string>();
  private readonly listeners = new Map<string, FakeListener[]>();

  constructor(tagName: string, ownerDocument: FakeDocument) {
    this.tagName = tagName.toUpperCase();
    this.ownerDocument = ownerDocument;
  }

  get firstChild(): FakeElement | null {
    return this.children[0] ?? null;
  }

  get textContent(): string {
    if (this.children.length === 0) return this.ownText;
    return this.children.map((child) => child.textContent).join("");
  }

  set textContent(next: string) {
    for (const child of this.children) {
      child.parentNode = null;
    }
    this.children.length = 0;
    this.ownText = String(next);
  }

  get innerHTML(): string {
    throw new Error("HTML interpolation via innerHTML is forbidden");
  }

  set innerHTML(_value: string) {
    throw new Error("HTML interpolation via innerHTML is forbidden");
  }

  get outerHTML(): string {
    throw new Error("HTML interpolation via outerHTML is forbidden");
  }

  set outerHTML(_value: string) {
    throw new Error("HTML interpolation via outerHTML is forbidden");
  }

  insertAdjacentHTML(): never {
    throw new Error("HTML interpolation via insertAdjacentHTML is forbidden");
  }

  appendChild(child: FakeElement): FakeElement {
    if (child.parentNode) {
      child.parentNode.removeChild(child);
    }
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child: FakeElement): FakeElement {
    const idx = this.children.indexOf(child);
    if (idx >= 0) {
      this.children.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  setAttribute(name: string, value: string): void {
    const str = String(value);
    this.attrs.set(name, str);
    if (name === "class") this.className = str;
    if (name === "type") this.type = str;
  }

  getAttribute(name: string): string | null {
    if (name === "class") return this.className;
    if (name === "type" && this.type) return this.type;
    return this.attrs.get(name) ?? null;
  }

  addEventListener(eventName: string, listener: FakeListener): void {
    const list = this.listeners.get(eventName) ?? [];
    list.push(listener);
    this.listeners.set(eventName, list);
  }

  focus() {
    this.ownerDocument.activeElement = this;
  }

  dispatchEvent(eventName: string, key = ""): FakeEvent {
    const event: FakeEvent = {
      type: eventName,
      key,
      defaultPrevented: false,
      preventDefault() {
        this.defaultPrevented = true;
      },
    };
    const list = this.listeners.get(eventName) ?? [];
    for (const listener of list.slice()) {
      listener(event);
    }
    return event;
  }

  click(): void {
    if (this.disabled) return;
    if (this.tagName === "INPUT" && this.type === "checkbox") {
      this.checked = !this.checked;
      this.dispatchEvent("click");
      this.dispatchEvent("change");
      return;
    }
    const clickEvent = this.dispatchEvent("click");
    if (
      !clickEvent.defaultPrevented &&
      this.tagName === "BUTTON" &&
      this.type === "submit"
    ) {
      let current: FakeElement | null = this.parentNode;
      while (current) {
        if (current.tagName === "FORM") {
          current.dispatchEvent("submit");
          break;
        }
        current = current.parentNode;
      }
    }
  }
}

class FakeDocument {
  activeElement: FakeElement | null = null;
  createElement(tagName: string): FakeElement {
    return new FakeElement(tagName, this);
  }

  write(): never {
    throw new Error("HTML interpolation via document.write is forbidden");
  }
}

function findAll(
  root: FakeElement,
  predicate: (el: FakeElement) => boolean,
): FakeElement[] {
  const matches: FakeElement[] = [];
  const visit = (node: FakeElement): void => {
    if (predicate(node)) matches.push(node);
    for (const child of node.children) {
      visit(child);
    }
  };
  visit(root);
  return matches;
}

function findOne(
  root: FakeElement,
  predicate: (el: FakeElement) => boolean,
): FakeElement {
  const matches = findAll(root, predicate);
  NodeAssert.equal(
    matches.length,
    1,
    `Expected 1 matching element, found ${matches.length}`,
  );
  return required(matches[0]);
}

function findByAttr(
  root: FakeElement,
  attr: string,
  value: string,
): FakeElement {
  return findOne(root, (el) => el.getAttribute(attr) === value);
}

function findAllByAttr(
  root: FakeElement,
  attr: string,
  value?: string,
): FakeElement[] {
  return findAll(root, (el) => {
    const actual = el.getAttribute(attr);
    return value === undefined ? actual !== null : actual === value;
  });
}

async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 32; i += 1) {
    await Promise.resolve();
  }
}

const RealDate = Date;

function createFixedDateClass(fixedNow: number): DateConstructor {
  class FixedDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) {
        super(fixedNow);
      } else if (args.length === 1) {
        super(args[0] as string | number | Date);
      } else {
        super(
          ...(args as [
            number,
            number,
            number?,
            number?,
            number?,
            number?,
            number?,
          ]),
        );
      }
    }

    static override now(): number {
      return fixedNow;
    }
  }
  return FixedDate as unknown as DateConstructor;
}

interface MockTab {
  id: number;
  url: string;
  title?: string;
  active?: boolean;
  pinned?: boolean;
  audible?: boolean;
  incognito?: boolean;
  attention?: boolean;
  dirty?: boolean;
  status?: string;
  lastAccessed?: number;
  index?: number;
  cookieStoreId?: string;
  sharingState?: {
    camera?: boolean;
    microphone?: boolean;
    screen?: boolean;
  };
}

interface MockHistoryItem {
  url: string;
  title?: string;
  lastVisitTime?: number;
  visitCount?: number;
}

interface PopupApi {
  browser: Record<string, unknown>;
  root: FakeElement;
  done: (message: string) => void;
  fail: (error: unknown) => void;
  tab?: MockTab;
  back: () => void;
}

interface RegisteredBrowserTools {
  existingTool?: unknown;
  cleanup: (api: PopupApi) => Promise<void>;
  history: (api: PopupApi) => Promise<void>;
}

function loadOrganizeModule(options?: {
  fixedNow?: number;
  existingRegistry?: Record<string, unknown>;
}): { doc: FakeDocument; browserTools: RegisteredBrowserTools } {
  const doc = new FakeDocument();
  const FixedDate = createFixedDateClass(options?.fixedNow ?? FIXED_NOW);
  const sandbox: Record<string, unknown> = {
    document: doc,
    Date: FixedDate,
    URL,
    Math,
    Map,
    Set,
    Array,
    Object,
    Promise,
    Error,
    RegExp,
    Number,
    String,
    Boolean,
    JSON,
  };
  if (options?.existingRegistry) {
    sandbox.browserTools = options.existingRegistry;
  }
  sandbox.globalThis = sandbox;
  NodeVM.runInNewContext(ORGANIZE_SOURCE, sandbox, { filename: ORGANIZE_PATH });
  return {
    doc,
    browserTools: sandbox.browserTools as RegisteredBrowserTools,
  };
}

NodeTest.describe("browser-tools organize.js", () => {
  NodeTest.it(
    "registers cleanup and history without clobbering globals, avoids HTML interpolation, and cancels stale loads on back()",
    async () => {
      const sentinel = { id: "keep-me" };
      const { doc, browserTools } = loadOrganizeModule({
        existingRegistry: { existingTool: sentinel },
      });

      NodeAssert.equal(browserTools.existingTool, sentinel);
      NodeAssert.equal(typeof browserTools.cleanup, "function");
      NodeAssert.equal(typeof browserTools.history, "function");

      NodeAssert.equal(
        /\b(?:innerHTML|outerHTML|insertAdjacentHTML|localStorage|sessionStorage|XMLHttpRequest|sendNativeMessage)\b/u.test(
          ORGANIZE_SOURCE,
        ),
        false,
      );
      NodeAssert.equal(/\bdocument\.write\b/u.test(ORGANIZE_SOURCE), false);
      NodeAssert.equal(/\bfetch\s*\(/u.test(ORGANIZE_SOURCE), false);
      NodeAssert.equal(ORGANIZE_SOURCE.includes("\u2014"), false);

      let resolveTabs: ((tabs: MockTab[]) => void) | null = null;
      let backCount = 0;
      const root = doc.createElement("div");
      const loadPromise = browserTools.cleanup({
        browser: {
          tabs: {
            query: () =>
              new Promise<MockTab[]>((resolve) => {
                resolveTabs = resolve;
              }),
          },
          storage: {
            local: {
              get: async () => ({}),
              set: async () => {},
            },
          },
        },
        root,
        done: () => {},
        fail: () => {},
        back: () => {
          backCount += 1;
          root.textContent = "main menu";
        },
      });

      findByAttr(root, "data-action", "back").click();
      NodeAssert.equal(backCount, 1);
      NodeAssert.equal(root.textContent, "main menu");

      resolveTabs?.([
        {
          id: 1,
          url: "https://old.example.com",
          title: "Old",
          lastAccessed: FIXED_NOW - 5 * DAY_MS,
        },
      ]);
      await loadPromise;
      NodeAssert.equal(root.textContent, "main menu");
    },
  );

  NodeTest.it(
    "identifies duplicate and inactive tabs while excluding pinned, audible, active, private, internal, and dirty-risk tabs",
    async () => {
      const { doc, browserTools } = loadOrganizeModule();
      const root = doc.createElement("div");
      const removeCalls: number[][] = [];

      const tabs: MockTab[] = [
        {
          id: 1,
          url: "https://docs.example.com/guide#top",
          title: "Guide Active",
          active: true,
          lastAccessed: FIXED_NOW - 10_000,
          index: 0,
        },
        {
          id: 2,
          url: "https://docs.example.com/guide#bottom",
          title: "Guide Duplicate",
          lastAccessed: FIXED_NOW - 5_000,
          index: 1,
        },
        {
          id: 3,
          url: "https://news.example.com/story",
          title: "Story Newest",
          lastAccessed: FIXED_NOW - 60_000,
          index: 2,
        },
        {
          id: 4,
          url: "https://news.example.com/story",
          title: "Story Duplicate And Stale",
          lastAccessed: FIXED_NOW - 3 * DAY_MS,
          index: 3,
        },
        {
          id: 5,
          url: "https://news.example.com/story",
          title: "Story Work Container",
          cookieStoreId: "firefox-container-2",
          lastAccessed: FIXED_NOW - 60_000,
          index: 4,
        },
        {
          id: 6,
          url: "https://app.example.com/#/inbox",
          title: "SPA Inbox",
          lastAccessed: FIXED_NOW - 60_000,
          index: 5,
        },
        {
          id: 7,
          url: "https://app.example.com/#/sent",
          title: "SPA Sent",
          lastAccessed: FIXED_NOW - 60_000,
          index: 6,
        },
        {
          id: 8,
          url: "https://old.example.com/post",
          title: "Old Post",
          lastAccessed: FIXED_NOW - 5 * DAY_MS,
          index: 7,
        },
        {
          id: 9,
          url: "https://pinned.example.com",
          title: "Pinned App",
          pinned: true,
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 10,
          url: "https://music.example.com",
          title: "Playing Music",
          audible: true,
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 11,
          url: "https://news.example.com/story",
          title: "Private Story",
          incognito: true,
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 12,
          url: "about:preferences",
          title: "Zen Settings",
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 13,
          url: "https://alert.example.com",
          title: "Pending Prompt",
          attention: true,
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 14,
          url: "https://call.example.com",
          title: "Mic Active",
          sharingState: { microphone: true },
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 15,
          url: "https://slow.example.com",
          title: "Still Submitting",
          status: "loading",
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 16,
          url: "https://form.example.com",
          title: "Dirty Form",
          dirty: true,
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 17,
          url: "https://notes.example.com/view",
          title: "* Report.md",
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 18,
          url: "https://shop.example.com/checkout",
          title: "Checkout",
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 19,
          url: "https://docs.google.com/document/d/abc",
          title: "Quarterly Doc",
          lastAccessed: FIXED_NOW - 10 * DAY_MS,
        },
        {
          id: 20,
          url: "https://recent.example.com/read",
          title: "Two Hours Old",
          lastAccessed: FIXED_NOW - 2 * HOUR_MS,
        },
      ];

      await browserTools.cleanup({
        browser: {
          tabs: {
            query: async () => tabs,
            remove: async (ids: number[]) => {
              removeCalls.push(ids);
            },
          },
          storage: {
            local: {
              get: async () => ({}),
              set: async () => {},
            },
          },
        },
        root,
        tab: tabs[0],
        done: () => {},
        fail: (err) => {
          NodeAssert.fail(`Unexpected fail: ${String(err)}`);
        },
        back: () => {},
      });

      const candidateIds = (): string[] =>
        findAllByAttr(root, "data-candidate-row").map((el) =>
          required(el.getAttribute("data-candidate-row")),
        );

      NodeAssert.deepEqual(candidateIds(), ["2", "4", "8"]);
      NodeAssert.equal(removeCalls.length, 0);

      const dupAndStaleRow = findByAttr(root, "data-candidate-row", "4");
      NodeAssert.ok(dupAndStaleRow.textContent.includes("Duplicate"));
      NodeAssert.ok(dupAndStaleRow.textContent.includes("Inactive 3d"));

      findByAttr(root, "data-filter", "duplicates").click();
      NodeAssert.deepEqual(candidateIds(), ["2", "4"]);

      findByAttr(root, "data-filter", "inactive").click();
      NodeAssert.deepEqual(candidateIds(), ["4", "8"]);

      findByAttr(root, "data-filter", "all").click();
      findByAttr(root, "data-threshold", "1h").click();
      await flushMicrotasks();
      NodeAssert.deepEqual(candidateIds(), ["2", "4", "8", "20"]);
      NodeAssert.equal(removeCalls.length, 0);

      findByAttr(root, "data-action", "toggle-protected").click();
      const protectedList = findByAttr(root, "data-role", "protected-list");
      NodeAssert.deepEqual(
        protectedList.children.map((row) =>
          row.children.map((cell) => cell.textContent),
        ),
        [
          ["Guide Active", "active"],
          ["Pinned App", "pinned"],
          ["Playing Music", "audible"],
          ["Private Story", "private"],
          ["Zen Settings", "internal page"],
          ["Pending Prompt", "needs attention"],
          ["Mic Active", "sharing media"],
          ["Still Submitting", "page loading"],
          ["Dirty Form", "unsaved changes"],
          ["* Report.md", "possible unsaved changes"],
          ["Checkout", "active form or editor"],
          ["Quarterly Doc", "live editor or call"],
        ],
      );
    },
  );

  NodeTest.it(
    "writes archive before closing, aborts close if archive write fails, re-checks live safety, and restores URLs via undo and archive",
    async () => {
      const { doc, browserTools } = loadOrganizeModule();
      const storageMap = new Map<string, unknown>();
      const ops: string[] = [];
      const createdTabs: Array<{
        url: string;
        active?: boolean;
        cookieStoreId?: string;
      }> = [];
      const doneMessages: string[] = [];
      const failMessages: string[] = [];

      let failStorageWrite = true;
      let failCreateUrl: string | null = null;
      let liveTabs: MockTab[] = [
        {
          id: 1,
          url: "https://active.example.com",
          title: "Active",
          active: true,
        },
        {
          id: 2,
          url: "https://stale-a.example.com/page",
          title: "Stale A",
          lastAccessed: FIXED_NOW - 4 * DAY_MS,
        },
        {
          id: 3,
          url: "https://stale-b.example.com/page",
          title: "Stale B",
          lastAccessed: FIXED_NOW - 3 * DAY_MS,
        },
        {
          id: 4,
          url: "https://stale-c.example.com/page",
          title: "Stale C",
          lastAccessed: FIXED_NOW - 2 * DAY_MS,
        },
      ];

      const browser = {
        tabs: {
          query: async () => liveTabs.map((t) => ({ ...t })),
          remove: async (ids: number[]) => {
            ops.push(`tabs.remove:${ids.join(",")}`);
            const toClose = new Set(ids);
            liveTabs = liveTabs.filter((t) => !toClose.has(t.id));
          },
          create: async (props: {
            url: string;
            active?: boolean;
            cookieStoreId?: string;
          }) => {
            if (failCreateUrl && props.url === failCreateUrl) {
              throw new Error("Simulated restore failure");
            }
            createdTabs.push({ ...props });
            const nextId = Math.max(0, ...liveTabs.map((t) => t.id)) + 1;
            const created: MockTab = {
              id: nextId,
              url: props.url,
              title: props.url,
              lastAccessed: FIXED_NOW,
            };
            liveTabs.push(created);
            return created;
          },
        },
        storage: {
          local: {
            get: async (key: string) =>
              storageMap.has(key)
                ? { [key]: structuredClone(storageMap.get(key)) }
                : {},
            set: async (items: Record<string, unknown>) => {
              ops.push("storage.set");
              if (failStorageWrite) {
                throw new Error("Disk full");
              }
              for (const [k, v] of Object.entries(items)) {
                storageMap.set(k, structuredClone(v));
              }
            },
          },
        },
      };

      const root = doc.createElement("div");
      const api: PopupApi = {
        browser,
        root,
        tab: liveTabs[0],
        done: (msg) => doneMessages.push(msg),
        fail: (err) => failMessages.push(String(err)),
        back: () => {},
      };

      await browserTools.cleanup(api);

      findByAttr(root, "data-action", "archive-close").click();
      await flushMicrotasks();
      NodeAssert.equal(
        ops.some((op) => op.startsWith("tabs.remove")),
        false,
      );
      NodeAssert.equal(liveTabs.length, 4);
      NodeAssert.ok(failMessages.some((m) => m.includes("Disk full")));

      failStorageWrite = false;
      ops.length = 0;
      failMessages.length = 0;

      findByAttr(root, "data-candidate-id", "4").click();
      NodeAssert.equal(
        findByAttr(root, "data-action", "archive-close").textContent,
        "Archive & Close (2)",
      );

      liveTabs = liveTabs.map((t) => (t.id === 3 ? { ...t, pinned: true } : t));

      findByAttr(root, "data-action", "archive-close").click();
      await flushMicrotasks();

      NodeAssert.deepEqual(ops, ["storage.set", "tabs.remove:2"]);
      NodeAssert.equal(
        liveTabs.some((t) => t.id === 2),
        false,
      );
      NodeAssert.equal(
        liveTabs.some((t) => t.id === 3),
        true,
      );
      NodeAssert.equal(
        liveTabs.some((t) => t.id === 4),
        true,
      );
      NodeAssert.ok(
        doneMessages.at(-1)?.includes("1 skipped after safety check"),
      );

      findByAttr(root, "data-action", "undo").click();
      await flushMicrotasks();
      NodeAssert.deepEqual(createdTabs, [
        { url: "https://stale-a.example.com/page", active: false },
      ]);
      NodeAssert.equal(
        findAllByAttr(root, "data-role", "archive-section").length,
        0,
      );

      liveTabs.push({
        id: 5,
        url: "https://stale-d.example.com/page",
        title: "Stale D",
        lastAccessed: FIXED_NOW - 6 * DAY_MS,
      });
      const root2 = doc.createElement("div");
      await browserTools.cleanup({ ...api, root: root2 });
      findByAttr(root2, "data-action", "archive-close").click();
      await flushMicrotasks();

      const root3 = doc.createElement("div");
      await browserTools.cleanup({ ...api, root: root3 });
      NodeAssert.ok(
        findByAttr(root3, "data-role", "archive-section").textContent.includes(
          "Local Archive (2)",
        ),
      );

      createdTabs.length = 0;
      failCreateUrl = "https://stale-d.example.com/page";
      findByAttr(root3, "data-action", "restore-batch").click();
      await flushMicrotasks();

      NodeAssert.equal(createdTabs.length, 1);
      NodeAssert.equal(createdTabs[0]?.url, "https://stale-c.example.com/page");
      NodeAssert.ok(
        failMessages.at(-1)?.includes("1 failed and stayed in archive"),
      );
      NodeAssert.ok(
        findByAttr(root3, "data-role", "archive-section").textContent.includes(
          "Local Archive (1)",
        ),
      );

      failCreateUrl = null;
      findByAttr(root3, "data-action", "restore-tab").click();
      await flushMicrotasks();
      NodeAssert.equal(
        createdTabs.at(-1)?.url,
        "https://stale-d.example.com/page",
      );
      NodeAssert.equal(
        findAllByAttr(root3, "data-role", "archive-section").length,
        0,
      );
    },
  );

  NodeTest.it(
    "gates Smart History behind direct-click optional permission, allows revoke, and never touches storage",
    async () => {
      const { doc, browserTools } = loadOrganizeModule();
      const root = doc.createElement("div");
      let granted = false;
      let nextGrantResult = false;
      let requestCalls = 0;
      let removeCalls = 0;
      let searchCalls = 0;
      const doneMessages: string[] = [];
      const failMessages: string[] = [];

      const browser: Record<string, unknown> = {
        permissions: {
          contains: async ({ permissions }: { permissions: string[] }) => {
            NodeAssert.deepEqual([...permissions], ["history"]);
            return granted;
          },
          request: ({ permissions }: { permissions: string[] }) => {
            NodeAssert.deepEqual([...permissions], ["history"]);
            requestCalls += 1;
            granted = nextGrantResult;
            if (granted) {
              browser.history = {
                search: async () => {
                  searchCalls += 1;
                  return [];
                },
              };
            }
            return Promise.resolve(granted);
          },
          remove: async ({ permissions }: { permissions: string[] }) => {
            NodeAssert.deepEqual([...permissions], ["history"]);
            removeCalls += 1;
            granted = false;
            delete browser.history;
            return true;
          },
        },
        storage: {
          local: {
            get: async () => {
              throw new Error("Smart History must not read browser.storage");
            },
            set: async () => {
              throw new Error("Smart History must not write browser.storage");
            },
          },
        },
        tabs: {
          create: async () => ({}),
        },
      };

      await browserTools.history({
        browser,
        root,
        done: (msg) => doneMessages.push(msg),
        fail: (err) => failMessages.push(String(err)),
        back: () => {},
      });

      NodeAssert.equal(requestCalls, 0);
      NodeAssert.equal(searchCalls, 0);
      NodeAssert.equal(
        findAllByAttr(root, "data-role", "permission-gate").length,
        1,
      );

      findByAttr(root, "data-action", "enable-history").click();
      NodeAssert.equal(requestCalls, 1);
      await flushMicrotasks();
      NodeAssert.equal(
        findAllByAttr(root, "data-role", "permission-gate").length,
        1,
      );
      NodeAssert.equal(searchCalls, 0);
      NodeAssert.ok(failMessages.at(-1)?.includes("declined"));

      nextGrantResult = true;
      findByAttr(root, "data-action", "enable-history").click();
      NodeAssert.equal(requestCalls, 2);
      await flushMicrotasks();
      NodeAssert.equal(
        findAllByAttr(root, "data-role", "history-form").length,
        1,
      );
      NodeAssert.equal(searchCalls, 0);
      NodeAssert.equal(doneMessages.at(-1), "History search enabled");

      findByAttr(root, "data-action", "revoke-history").click();
      await flushMicrotasks();
      NodeAssert.equal(removeCalls, 1);
      NodeAssert.equal(
        findAllByAttr(root, "data-role", "permission-gate").length,
        1,
      );
    },
  );

  NodeTest.it(
    "runs on-demand token and date history search with explicit startTime: 0, ranking, date validation, and safe tab opening",
    async () => {
      const { doc, browserTools } = loadOrganizeModule();
      const root = doc.createElement("div");
      const searchQueries: Array<Record<string, unknown>> = [];
      const openedUrls: string[] = [];
      const doneMessages: string[] = [];
      const failMessages: string[] = [];

      const dec14Noon = new RealDate(2026, 11, 14, 12, 0, 0, 0).getTime();
      const dec14Start = new RealDate(2026, 11, 14, 0, 0, 0, 0).getTime();
      const dec14End = new RealDate(2026, 11, 14, 23, 59, 59, 999).getTime();

      const fixtureItems: MockHistoryItem[] = [
        {
          url: "https://github.com/org/zen-tools/issues/42",
          title: "Zen Tab Cleanup design",
          lastVisitTime: FIXED_NOW - 2 * HOUR_MS,
          visitCount: 5,
        },
        {
          url: "https://docs.github.com/zen/tab-cleanup-guide",
          title: "Archive overview for tab cleanup in zen",
          lastVisitTime: dec14Noon,
          visitCount: 1,
        },
        {
          url: "https://github.com/org/zen-tools/discussions/99",
          title: "Zen Tab Cleanup reddit thread mirror",
          lastVisitTime: FIXED_NOW - HOUR_MS,
          visitCount: 20,
        },
        {
          url: "https://example.org/zen-tab-cleanup",
          title: "Zen Tab Cleanup outside GitHub",
          lastVisitTime: FIXED_NOW - 40 * DAY_MS,
          visitCount: 10,
        },
        {
          url: "javascript:alert(1)",
          title: "Zen Tab Cleanup unsafe",
          lastVisitTime: FIXED_NOW - 1_000,
          visitCount: 99,
        },
      ];

      await browserTools.history({
        browser: {
          permissions: {
            contains: async () => true,
            request: async () => true,
          },
          history: {
            search: async (query: Record<string, unknown>) => {
              searchQueries.push(query);
              return fixtureItems;
            },
          },
          tabs: {
            create: async ({ url }: { url: string }) => {
              openedUrls.push(url);
              return {};
            },
          },
          storage: {
            local: {
              get: async () => {
                throw new Error("Smart History must not touch browser.storage");
              },
              set: async () => {
                throw new Error("Smart History must not touch browser.storage");
              },
            },
          },
        },
        root,
        done: (msg) => doneMessages.push(msg),
        fail: (err) => failMessages.push(String(err)),
        back: () => {},
      });

      NodeAssert.equal(searchQueries.length, 0);

      const queryInput = findByAttr(root, "data-field", "query");
      queryInput.value = 'zen "tab cleanup" -reddit site:github.com';
      queryInput.dispatchEvent("input");
      findByAttr(root, "data-action", "search-history").click();
      await flushMicrotasks();

      NodeAssert.equal(searchQueries.length, 1);
      NodeAssert.equal(searchQueries[0]?.text, "tab cleanup");
      NodeAssert.equal(searchQueries[0]?.startTime, 0);

      const matchedUrls = (): string[] =>
        findAllByAttr(root, "data-history-url").map((el) =>
          required(el.getAttribute("data-history-url")),
        );

      NodeAssert.deepEqual(matchedUrls(), [
        "https://github.com/org/zen-tools/issues/42",
        "https://docs.github.com/zen/tab-cleanup-guide",
      ]);

      const queryInput2 = findByAttr(root, "data-field", "query");
      queryInput2.value = "date:2026-12-14";
      queryInput2.dispatchEvent("input");
      findByAttr(root, "data-action", "search-history").click();
      await flushMicrotasks();

      NodeAssert.equal(searchQueries.at(-1)?.startTime, dec14Start);
      NodeAssert.equal(searchQueries.at(-1)?.endTime, dec14End);
      NodeAssert.deepEqual(matchedUrls(), [
        "https://docs.github.com/zen/tab-cleanup-guide",
      ]);

      const queryInput3 = findByAttr(root, "data-field", "query");
      queryInput3.value = "last:7d";
      queryInput3.dispatchEvent("input");
      findByAttr(root, "data-action", "search-history").click();
      await flushMicrotasks();

      NodeAssert.equal(searchQueries.at(-1)?.startTime, FIXED_NOW - 7 * DAY_MS);
      NodeAssert.equal(
        matchedUrls().includes("https://example.org/zen-tab-cleanup"),
        false,
      );
      NodeAssert.equal(matchedUrls().includes("javascript:alert(1)"), false);

      const countBeforeInvalid = searchQueries.length;
      const fromInput = findByAttr(root, "data-field", "from-date");
      const toInput = findByAttr(root, "data-field", "to-date");
      fromInput.value = "2026-12-15";
      fromInput.dispatchEvent("change");
      toInput.value = "2026-12-10";
      toInput.dispatchEvent("change");
      findByAttr(root, "data-action", "search-history").click();
      await flushMicrotasks();

      NodeAssert.equal(searchQueries.length, countBeforeInvalid);
      NodeAssert.ok(
        failMessages
          .at(-1)
          ?.includes("Start date must be on or before end date"),
      );

      const query = findByAttr(root, "data-field", "query");
      query.value = "site:github.com -reddit";
      findByAttr(root, "data-field", "from-date").value = "2026-12-14";
      findByAttr(root, "data-field", "to-date").value = "2026-12-17";
      findByAttr(root, "data-role", "history-form").dispatchEvent("submit");
      await flushMicrotasks();
      const rows = findAllByAttr(root, "data-history-url");
      NodeAssert.equal(rows.length, 2);
      NodeAssert.equal(doc.activeElement, rows[0]);
      required(rows[0]).dispatchEvent("keydown", "ArrowDown");
      NodeAssert.equal(doc.activeElement, rows[1]);
      NodeAssert.equal(required(rows[1]).tagName, "BUTTON");
      required(rows[1]).click();
      await flushMicrotasks();

      NodeAssert.deepEqual(openedUrls, [
        required(rows[1]).getAttribute("data-history-url"),
      ]);
      NodeAssert.ok(doneMessages.at(-1)?.startsWith("Opened "));
    },
  );
});
