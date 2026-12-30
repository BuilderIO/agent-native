import { getExtensionApi } from "./shared/browserApi.ts";
import { normalizeHttpUrl, sanitizeSingleLine } from "./shared/privacy.ts";
import type { PendingSelectionDraft } from "./shared/types.ts";

const MENU_ASK_ID = "browser-research-ask-selection";
const MENU_ANNOTATE_ID = "browser-research-annotate-selection";

// Ephemeral in-memory draft from explicit right-click menu action.
// Never persisted to storage.local until the user deliberately saves inside the panel.
let pendingDraft: (PendingSelectionDraft & { windowId: number }) | null = null;

function registerMenus(): void {
  const api = getExtensionApi();
  if (!api?.contextMenus?.create) return;
  const setup = () => {
    api.contextMenus?.create?.({
      id: MENU_ASK_ID,
      title: "Ask @Claude about selection (review first)",
      contexts: ["selection"],
    });
    api.contextMenus?.create?.({
      id: MENU_ANNOTATE_ID,
      title: "Annotate selection in Browser Research",
      contexts: ["selection"],
    });
  };
  if (api.contextMenus.removeAll) {
    try {
      const maybePromise = api.contextMenus.removeAll() as
        | Promise<void>
        | undefined;
      if (maybePromise && typeof maybePromise.then === "function") {
        void maybePromise.then(setup, setup);
      } else {
        setup();
      }
    } catch {
      setup();
    }
  } else {
    setup();
  }
}

function configureSidePanel(): void {
  const api = getExtensionApi();
  if (api?.sidePanel?.setPanelBehavior) {
    void api.sidePanel
      .setPanelBehavior({ openPanelOnActionClick: true })
      .catch(() => {
        // Fallback popup.html handles browsers where sidePanel behavior is unavailable.
      });
  }
}

export function initBackground(): void {
  const api = getExtensionApi();
  if (!api) return;

  api.runtime?.onInstalled?.addListener(() => {
    registerMenus();
    configureSidePanel();
  });

  // Register on startup too in case of temporary add-on reload without onInstalled.
  configureSidePanel();

  api.contextMenus?.onClicked?.addListener((info, tab) => {
    if (
      info.menuItemId !== MENU_ASK_ID &&
      info.menuItemId !== MENU_ANNOTATE_ID
    ) {
      return;
    }
    const quote = (info.selectionText ?? "").trim();
    if (!quote || typeof tab?.windowId !== "number") return;

    const rawUrl = tab.url ?? "";
    const normalized = normalizeHttpUrl(rawUrl) ?? "";
    pendingDraft = {
      windowId: tab.windowId,
      mode: info.menuItemId === MENU_ASK_ID ? "ask" : "annotate",
      quote,
      pageTitle: sanitizeSingleLine(tab.title ?? normalized, 180),
      pageUrl: normalized,
      createdAt: new Date().toISOString(),
    };

    // An already-open sidebar won't receive another load event.
    void api.runtime
      ?.sendMessage?.({ type: "selectionReady", windowId: tab.windowId })
      .catch(() => {});
    // Open UI for explicit user review. NEVER auto-send from context menu clicks.
    if (api.sidePanel?.open) {
      void api.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
    } else if (api.sidebarAction?.open) {
      void api.sidebarAction.open().catch(() => {});
    }
  });

  api.runtime?.onMessage?.addListener((message, sender, sendResponse) => {
    // Strictly reject external or webpage senders.
    if (!api.runtime?.id || sender.id !== api.runtime.id || sender.tab) {
      return false;
    }
    if (
      message &&
      typeof message === "object" &&
      (message as { readonly type?: unknown }).type === "consumePendingDraft"
    ) {
      if (
        !pendingDraft ||
        pendingDraft.windowId !== (message as { windowId?: number }).windowId
      ) {
        sendResponse({ draft: null });
        return false;
      }
      const draft =
        Date.now() - Date.parse(pendingDraft.createdAt) < 60_000
          ? pendingDraft
          : null;
      pendingDraft = null;
      sendResponse({ draft });
      return false;
    }
    return false;
  });
}

initBackground();
