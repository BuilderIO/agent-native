import type { NativeMessagingTransport } from "../integration/nativeMessagingProvider.ts";
import { normalizeHttpUrl, sanitizeSingleLine } from "./privacy.ts";
import type { KeyValueStorageArea } from "./storage.ts";
import type {
  NativeHostRequest,
  PageRef,
  PendingSelectionDraft,
  ProposedTabGroup,
  SelectionCapture,
  TabCandidate,
} from "./types.ts";

// Minimal structural typing so the extension stays zero-dependency across Firefox & Chromium MV3.
interface BrowserTab {
  readonly id?: number;
  readonly windowId?: number;
  readonly title?: string;
  readonly url?: string;
  readonly active?: boolean;
}

interface ExtensionApi {
  readonly runtime?: {
    readonly id?: string;
    readonly lastError?: { readonly message?: string };
    sendMessage?(message: unknown): Promise<unknown>;
    sendNativeMessage?(application: string, message: unknown): Promise<unknown>;
    onMessage?: {
      addListener(
        listener: (
          message: unknown,
          sender: { readonly id?: string; readonly tab?: BrowserTab },
          sendResponse: (response?: unknown) => void,
        ) => boolean | void,
      ): void;
    };
    onInstalled?: {
      addListener(listener: () => void): void;
    };
  };
  readonly storage?: {
    readonly local?: {
      get(keys: string | string[]): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
  readonly permissions?: {
    contains(details: {
      readonly permissions: readonly string[];
    }): Promise<boolean>;
    request(details: {
      readonly permissions: readonly string[];
    }): Promise<boolean>;
    remove(details: {
      readonly permissions: readonly string[];
    }): Promise<boolean>;
  };
  readonly tabs?: {
    query(queryInfo: {
      readonly active?: boolean;
      readonly currentWindow?: boolean;
    }): Promise<BrowserTab[]>;
    group?(options: { readonly tabIds: number[] }): Promise<number>;
  };
  readonly tabGroups?: {
    update?(
      groupId: number,
      properties: { readonly title?: string; readonly color?: string },
    ): Promise<unknown>;
  };
  readonly scripting?: {
    executeScript<TArgs extends unknown[], TResult>(details: {
      readonly target: { readonly tabId: number };
      readonly func: (...args: TArgs) => TResult;
      readonly args?: TArgs;
    }): Promise<Array<{ readonly result?: TResult }>>;
  };
  readonly sidePanel?: {
    setPanelBehavior?(options: {
      readonly openPanelOnActionClick: boolean;
    }): Promise<void>;
    open?(options: {
      readonly windowId?: number;
      readonly tabId?: number;
    }): Promise<void>;
  };
  readonly sidebarAction?: {
    open?(): Promise<void>;
  };
  readonly contextMenus?: {
    removeAll?(): Promise<void>;
    create?(options: {
      readonly id: string;
      readonly title: string;
      readonly contexts: readonly string[];
    }): void;
    onClicked?: {
      addListener(
        listener: (
          info: {
            readonly menuItemId: string | number;
            readonly selectionText?: string;
          },
          tab?: BrowserTab,
        ) => void,
      ): void;
    };
  };
}

export function getExtensionApi(): ExtensionApi | null {
  const g = globalThis as { browser?: ExtensionApi; chrome?: ExtensionApi };
  return g.browser ?? g.chrome ?? null;
}

export function createExtensionStorage(): KeyValueStorageArea {
  const api = getExtensionApi();
  if (api?.storage?.local) {
    const local = api.storage.local;
    return {
      async get(key: string): Promise<Record<string, unknown>> {
        return local.get(key);
      },
      async set(items: Record<string, unknown>): Promise<void> {
        await local.set(items);
      },
    };
  }
  const memory = new Map<string, unknown>();
  return {
    async get(key: string): Promise<Record<string, unknown>> {
      return memory.has(key) ? { [key]: memory.get(key) } : {};
    },
    async set(items: Record<string, unknown>): Promise<void> {
      for (const [k, v] of Object.entries(items)) {
        memory.set(k, v);
      }
    },
  };
}

export async function hasOptionalPermission(
  permission: string,
): Promise<boolean> {
  const api = getExtensionApi();
  if (!api?.permissions?.contains) {
    return false;
  }
  try {
    return await api.permissions.contains({ permissions: [permission] });
    // coercion-ok: Treat unavailable optional permissions as denied.
  } catch {
    return false;
  }
}

export async function requestOptionalPermissions(
  permissions: readonly string[],
): Promise<boolean> {
  const api = getExtensionApi();
  if (!api?.permissions?.request) {
    return false;
  }
  try {
    return await api.permissions.request({ permissions });
    // coercion-ok: Treat unavailable optional permissions as denied.
  } catch {
    return false;
  }
}

export async function removeOptionalPermissions(
  permissions: readonly string[],
): Promise<boolean> {
  const api = getExtensionApi();
  if (!api?.permissions?.remove) {
    return false;
  }
  try {
    return await api.permissions.remove({ permissions });
    // coercion-ok: Treat unavailable optional permissions as denied.
  } catch {
    return false;
  }
}

export function createBrowserNativeTransport(): NativeMessagingTransport {
  return {
    hasNativeMessagingPermission: () =>
      hasOptionalPermission("nativeMessaging"),
    requestNativeMessagingPermission: () =>
      requestOptionalPermissions(["nativeMessaging"]),
    removeNativeMessagingPermission: () =>
      removeOptionalPermissions(["nativeMessaging"]),
    async sendNativeMessage(
      hostName: string,
      payload: NativeHostRequest,
    ): Promise<unknown> {
      const api = getExtensionApi();
      if (!api?.runtime?.sendNativeMessage) {
        throw new Error(
          "Native messaging API is unavailable in this browser context.",
        );
      }
      return api.runtime.sendNativeMessage(hostName, payload);
    },
  };
}

export async function consumePendingDraft(): Promise<PendingSelectionDraft | null> {
  const api = getExtensionApi();
  if (!api?.runtime?.sendMessage) {
    return null;
  }
  try {
    const tab = (
      await api.tabs?.query({ active: true, currentWindow: true })
    )?.[0];
    if (typeof tab?.windowId !== "number") return null;
    const res = (await api.runtime.sendMessage({
      type: "consumePendingDraft",
      windowId: tab.windowId,
    })) as {
      readonly draft?: PendingSelectionDraft | null;
    } | null;
    return res?.draft ?? null;
    // coercion-ok: A closed tab has no pending selection to consume.
  } catch {
    return null;
  }
}

export async function openResearchSidebar(): Promise<boolean> {
  const api = getExtensionApi();
  if (!api) return false;
  try {
    if (api.sidebarAction?.open) {
      await api.sidebarAction.open();
      return true;
    }
    if (api.sidePanel?.open && api.tabs?.query) {
      const [active] = await api.tabs.query({
        active: true,
        currentWindow: true,
      });
      if (active?.windowId !== undefined) {
        await api.sidePanel.open({ windowId: active.windowId });
        return true;
      }
    }
    // coercion-ok: False reports a failed browser operation to the caller.
  } catch {
    return false;
  }
  return false;
}

export function canOpenSidebarFromPopup(): boolean {
  const api = getExtensionApi();
  return Boolean(api?.sidebarAction?.open || api?.sidePanel?.open);
}

/**
 * Explicit activeTab-only read of the current tab's metadata.
 * Called only inside a user click gesture; never runs in the background.
 */
export async function captureActiveTabPageRef(): Promise<
  | { readonly ok: true; readonly page: PageRef; readonly tabId: number }
  | { readonly ok: false; readonly error: string }
> {
  const api = getExtensionApi();
  if (!api?.tabs?.query) {
    return { ok: false, error: "Tabs API unavailable." };
  }
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    if (!tab || typeof tab.id !== "number") {
      return { ok: false, error: "No active browser tab found." };
    }
    const rawUrl = tab.url ?? "";
    const normalized = normalizeHttpUrl(rawUrl);
    if (!normalized) {
      return {
        ok: false,
        error:
          "Active tab is a restricted browser page or activeTab access was not granted on this tab. Click the extension toolbar icon on a web page first.",
      };
    }
    return {
      ok: true,
      tabId: tab.id,
      page: {
        title: sanitizeSingleLine(tab.title || normalized, 180),
        url: rawUrl,
        normalizedUrl: normalized,
      },
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Could not read active tab.",
    };
  }
}

/**
 * Explicit activeTab one-shot selection capture via scripting.executeScript.
 * Captures ONLY the user's current text selection plus short surrounding context (never the whole page).
 */
export async function captureActiveTabSelection(): Promise<
  | { readonly ok: true; readonly capture: SelectionCapture }
  | { readonly ok: false; readonly error: string }
> {
  const api = getExtensionApi();
  if (!api?.scripting?.executeScript) {
    return { ok: false, error: "Scripting API unavailable in this context." };
  }
  const active = await captureActiveTabPageRef();
  if (!active.ok) {
    return active;
  }
  try {
    const results = await api.scripting.executeScript({
      target: { tabId: active.tabId },
      func: () => {
        const sel = window.getSelection();
        const quote = sel ? sel.toString().trim() : "";
        let prefix = "";
        let suffix = "";
        let heading = "";
        if (sel && sel.rangeCount > 0 && quote) {
          const range = sel.getRangeAt(0);
          const containerText = range.commonAncestorContainer.textContent ?? "";
          const idx = containerText.indexOf(quote);
          if (idx >= 0) {
            prefix = containerText.slice(Math.max(0, idx - 60), idx).trim();
            suffix = containerText
              .slice(idx + quote.length, idx + quote.length + 60)
              .trim();
          }
          const startEl =
            range.startContainer.nodeType === Node.ELEMENT_NODE
              ? (range.startContainer as Element)
              : range.startContainer.parentElement;
          const nearestHeading = startEl
            ?.closest("section, article, main, div")
            ?.querySelector("h1, h2, h3");
          heading = nearestHeading?.textContent.trim().slice(0, 120) ?? "";
        }
        return { quote, prefix, suffix, heading };
      },
    });
    const first = results[0]?.result;
    return {
      ok: true,
      capture: {
        quote: first?.quote ?? "",
        prefix: first?.prefix ?? "",
        suffix: first?.suffix ?? "",
        heading: first?.heading ?? "",
        page: active.page,
        capturedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `Could not read selection on active tab (${error.message}). Click the toolbar icon on a standard http/https page first.`
          : "Could not read selection on active tab.",
    };
  }
}

/**
 * Explicit one-shot visual highlight of a saved quote on the active page.
 * Injects a removable <mark> only when the user clicks Highlight.
 */
export async function highlightQuoteOnActiveTab(
  quote: string,
  annotationId: string,
): Promise<
  | { readonly ok: true; readonly matched: boolean }
  | { readonly ok: false; readonly error: string }
> {
  const api = getExtensionApi();
  if (!api?.scripting?.executeScript) {
    return { ok: false, error: "Scripting API unavailable." };
  }
  const active = await captureActiveTabPageRef();
  if (!active.ok) {
    return active;
  }
  const needle = quote.trim();
  if (!needle) {
    return { ok: false, error: "No quoted text to highlight." };
  }
  try {
    const results = await api.scripting.executeScript({
      target: { tabId: active.tabId },
      args: [needle, annotationId],
      func: (targetText: string, id: string) => {
        const existing = document.querySelector(
          `mark[data-an-research-id="${CSS.escape(id)}"]`,
        );
        if (existing instanceof HTMLElement) {
          existing.scrollIntoView({ behavior: "smooth", block: "center" });
          return true;
        }
        const walker = document.createTreeWalker(
          document.body,
          NodeFilter.SHOW_TEXT,
        );
        let node = walker.nextNode();
        while (node) {
          const text = node.textContent ?? "";
          const idx = text.indexOf(targetText);
          if (
            idx >= 0 &&
            node.parentElement &&
            !node.parentElement.closest("script,style,textarea,input")
          ) {
            const range = document.createRange();
            range.setStart(node, idx);
            range.setEnd(node, idx + targetText.length);
            const mark = document.createElement("mark");
            mark.dataset.anResearchId = id;
            mark.style.background = "rgba(250, 204, 21, 0.38)";
            mark.style.color = "inherit";
            mark.style.borderRadius = "2px";
            mark.style.padding = "0 2px";
            range.surroundContents(mark);
            mark.scrollIntoView({ behavior: "smooth", block: "center" });
            return true;
          }
          node = walker.nextNode();
        }
        return false;
      },
    });
    return { ok: true, matched: Boolean(results[0]?.result) };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not highlight quote on page.",
    };
  }
}

/**
 * Adds ONLY the active tab's title using activeTab (no URL stored, no `tabs` permission needed).
 */
export async function captureActiveTabTitleOnly(): Promise<
  | {
      readonly ok: true;
      readonly tabId: number;
      readonly windowId?: number;
      readonly title: string;
    }
  | { readonly ok: false; readonly error: string }
> {
  const api = getExtensionApi();
  if (!api?.tabs?.query) {
    return { ok: false, error: "Tabs API unavailable." };
  }
  try {
    const [tab] = await api.tabs.query({ active: true, currentWindow: true });
    if (!tab || typeof tab.id !== "number") {
      return { ok: false, error: "No active tab found." };
    }
    const title = sanitizeSingleLine(tab.title ?? "", 240);
    if (!title) {
      return {
        ok: false,
        error:
          "Active tab title is unavailable without activeTab access. Click the extension button on that tab or add a title manually.",
      };
    }
    return {
      ok: true,
      tabId: tab.id,
      ...(typeof tab.windowId === "number" ? { windowId: tab.windowId } : {}),
      title,
    };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? error.message
          : "Could not read active tab title.",
    };
  }
}

/**
 * Opt-in window tab title loader: requests optional `tabs` permission on click,
 * returns titles ONLY (never URLs) and leaves every tab UNCHECKED so the user explicitly chooses.
 */
export async function loadCurrentWindowTabTitlesOptIn(): Promise<
  | {
      readonly ok: true;
      readonly tabs: readonly {
        readonly tabId: number;
        readonly windowId?: number;
        readonly title: string;
      }[];
    }
  | { readonly ok: false; readonly error: string }
> {
  const api = getExtensionApi();
  if (!api?.tabs?.query) {
    return { ok: false, error: "Tabs API unavailable." };
  }
  const granted = await requestOptionalPermissions(["tabs"]);
  if (!granted) {
    return {
      ok: false,
      error:
        "Optional tabs permission was declined. You can still add the active tab or enter titles manually.",
    };
  }
  try {
    const rawTabs = await api.tabs.query({ currentWindow: true });
    const titles: {
      readonly tabId: number;
      readonly windowId?: number;
      readonly title: string;
    }[] = [];
    for (const tab of rawTabs) {
      if (typeof tab.id !== "number") continue;
      const title = sanitizeSingleLine(tab.title ?? "", 240);
      if (!title) continue;
      titles.push({
        tabId: tab.id,
        ...(typeof tab.windowId === "number" ? { windowId: tab.windowId } : {}),
        title,
      });
    }
    return { ok: true, tabs: titles };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error ? error.message : "Could not list window tabs.",
    };
  }
}

/**
 * Applies ONLY user-confirmed groups to still-present tabs that have real tabIds.
 * Requests optional `tabs` and `tabGroups` permissions on click and reports honestly if unsupported.
 */
export async function applyConfirmedTabGroups(
  confirmedGroups: readonly ProposedTabGroup[],
  candidatesByKey: ReadonlyMap<string, TabCandidate>,
): Promise<
  | {
      readonly ok: true;
      readonly appliedCount: number;
      readonly skippedManualCount: number;
    }
  | { readonly ok: false; readonly error: string }
> {
  const activeGroups = confirmedGroups.filter((g) => g.enabled);
  if (activeGroups.length === 0) {
    return {
      ok: false,
      error: "Enable at least one proposed group before applying.",
    };
  }

  const granted = await requestOptionalPermissions(["tabs", "tabGroups"]);
  if (!granted) {
    return {
      ok: false,
      error:
        "Optional tabGroups/tabs permission was declined. No tabs were modified.",
    };
  }

  const api = getExtensionApi();
  if (!api?.tabs?.group || !api.tabGroups?.update) {
    return {
      ok: false,
      error:
        "This browser build does not expose the WebExtension tabGroups API. Use Copy grouping checklist instead.",
    };
  }

  let appliedCount = 0;
  let skippedManualCount = 0;

  try {
    // Some browsers expose tabGroups only after the optional permission is granted.
    // Recheck the reviewed selection before moving any tabs, including after navigation.
    const live = new Map(
      (await api.tabs.query({ currentWindow: true })).map((tab) => [
        tab.id,
        tab,
      ]),
    );
    for (const key of activeGroups.flatMap((group) => group.keys)) {
      const candidate = candidatesByKey.get(key);
      if (!candidate?.selected)
        return {
          ok: false,
          error: "The selection changed. Review the tabs again.",
        };
      if (candidate.tabId === undefined) continue;
      const tab = live.get(candidate.tabId);
      if (
        !tab ||
        tab.windowId !== candidate.windowId ||
        sanitizeSingleLine(tab.title ?? "", 240) !== candidate.title
      ) {
        return {
          ok: false,
          error:
            "A tab changed or closed. Refresh the list and review the groups again.",
        };
      }
    }
    for (const group of activeGroups) {
      const tabIds: number[] = [];
      for (const key of group.keys) {
        const candidate = candidatesByKey.get(key);
        if (candidate && typeof candidate.tabId === "number") {
          tabIds.push(candidate.tabId);
        } else {
          skippedManualCount += 1;
        }
      }
      if (tabIds.length === 0) continue;
      const groupId = await api.tabs.group({ tabIds });
      await api.tabGroups.update(groupId, {
        title: group.name,
        color: group.color,
      });
      appliedCount += 1;
    }
    if (appliedCount === 0) {
      return {
        ok: false,
        error:
          "None of the confirmed groups contained live browser tab IDs (manual-only entries cannot be grouped in the browser).",
      };
    }
    return { ok: true, appliedCount, skippedManualCount };
  } catch (error) {
    return {
      ok: false,
      error:
        error instanceof Error
          ? `Could not apply tab groups: ${error.message}`
          : "Could not apply tab groups.",
    };
  }
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (
      typeof navigator !== "undefined" &&
      "clipboard" in navigator &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    // coercion-ok: Try the selection API when clipboard access is denied.
  } catch {
    // Fall through to legacy selection copy inside extension page.
  }
  try {
    if (typeof document !== "undefined") {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "true");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const copied = document.execCommand("copy");
      area.remove();
      return copied;
    }
    // coercion-ok: False reports a failed browser operation to the caller.
  } catch {
    return false;
  }
  return false;
}
