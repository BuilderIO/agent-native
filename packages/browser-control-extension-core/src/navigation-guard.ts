// Adapted alongside browser-control-extension-core at c11def21ec6f59c3e5a0d5c226e428d9782f7a7e (MIT).
import { sendDebuggerCommand } from "./chrome-debugger";

/** Intercepts document requests before they are sent, including redirect hops. */
const guards = new Map<number, Set<string>>();
let listening = false;
function onEvent(
  source: chrome.debugger.Debuggee,
  method: string,
  params?: object,
): void {
  if (source.tabId === undefined) return;
  if (method !== "Fetch.requestPaused") return;
  const origins = guards.get(source.tabId);
  const p = params as
    | { requestId?: string; request?: { url?: string } }
    | undefined;
  if (!p?.requestId) return;
  let permitted = false;
  try {
    permitted = !!origins && origins.has(new URL(p.request?.url ?? "").origin);
  } catch {
    permitted = false;
  }
  void sendDebuggerCommand(
    source,
    permitted ? "Fetch.continueRequest" : "Fetch.failRequest",
    permitted
      ? { requestId: p.requestId }
      : { requestId: p.requestId, errorReason: "Aborted" },
  ).catch(() => {
    /* the request remains paused if Chrome rejects the decision */
  });
}
export async function installNavigationGuard(
  tabId: number,
  origins: Set<string>,
): Promise<void> {
  if (!listening) {
    chrome.debugger.onEvent.addListener(onEvent);
    listening = true;
  }
  guards.set(tabId, new Set(origins));
  try {
    await sendDebuggerCommand({ tabId }, "Fetch.enable", {
      patterns: [{ resourceType: "Document", requestStage: "Request" }],
    });
  } catch (error) {
    guards.delete(tabId);
    throw error;
  }
}
export function removeNavigationGuard(tabId: number): void {
  guards.delete(tabId);
}
