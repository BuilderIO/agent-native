import { isStandaloneHttpUrl } from "@shared/html-content";
import {
  INTERACT_CAPTURE,
  INTERACT_CAPTURE_RESULT,
  parseInteractCaptureResult,
  type InteractCaptureMode,
  type InteractCaptureResult,
} from "@shared/interact-capture";

const INTERACT_MARKUP_FRAME_SELECTOR =
  'iframe[data-an-prototype-preview][data-design-source-type="inline"][srcdoc]';

export type InteractCaptureSupport =
  | "supported"
  | "running-app"
  | "url-page"
  | "no-screen";

export function interactCaptureSupport(
  screen: { sourceType?: string; content?: string } | null | undefined,
): InteractCaptureSupport {
  if (!screen) return "no-screen";
  if (screen.sourceType === "localhost" || screen.sourceType === "fusion") {
    return "running-app";
  }
  if (isStandaloneHttpUrl(screen.content ?? "")) {
    return "url-page";
  }
  return "supported";
}

export function screenIdForInteractFrame(frame: HTMLIFrameElement): string {
  return (frame.getAttribute("data-screen-iframe-id") ?? "").replace(
    /::bp-\d+$/,
    "",
  );
}

export function interactMarkupFrames(
  documentRef: Pick<Document, "querySelectorAll"> = document,
): HTMLIFrameElement[] {
  return Array.from(
    documentRef.querySelectorAll<HTMLIFrameElement>(
      INTERACT_MARKUP_FRAME_SELECTOR,
    ),
  );
}

export function interactMarkupFrameForScreen(
  screenId: string,
  documentRef: Pick<Document, "querySelectorAll"> = document,
): HTMLIFrameElement | null {
  return (
    interactMarkupFrames(documentRef).find(
      (frame) => frame.getAttribute("data-screen-iframe-id") === screenId,
    ) ?? null
  );
}

export function interactFrameForMessageSource(
  source: MessageEventSource | null,
  documentRef: Pick<Document, "querySelectorAll"> = document,
): HTMLIFrameElement | null {
  if (!source) return null;
  return (
    interactMarkupFrames(documentRef).find(
      (frame) => frame.contentWindow === source,
    ) ?? null
  );
}

export function postToInteractFrame(
  frame: HTMLIFrameElement,
  message: Record<string, unknown>,
): boolean {
  const target = frame.contentWindow;
  if (!target) return false;
  target.postMessage(message, "*");
  return true;
}

let nextCaptureRequestId = 1;

export const INTERACT_CAPTURE_TIMEOUT_MS = 15_000;

export function requestInteractCapture(
  frame: HTMLIFrameElement,
  mode: InteractCaptureMode,
  options: {
    timeoutMs?: number;
    windowRef?: Pick<Window, "addEventListener" | "removeEventListener">;
  } = {},
): Promise<InteractCaptureResult> {
  const windowRef = options.windowRef ?? window;
  const requestId = nextCaptureRequestId++;
  return new Promise((resolve) => {
    const source = frame.contentWindow;
    if (!source) {
      resolve({ ok: false, reason: "snapshot-unavailable" });
      return;
    }
    const finish = (result: InteractCaptureResult) => {
      window.clearTimeout(timer);
      windowRef.removeEventListener("message", onMessage as EventListener);
      resolve(result);
    };
    const onMessage = (event: MessageEvent) => {
      if (event.source !== source) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || data.type !== INTERACT_CAPTURE_RESULT) return;
      if (data.requestId !== requestId) return;
      finish(parseInteractCaptureResult(data));
    };
    const timer = window.setTimeout(
      () => finish({ ok: false, reason: "snapshot-unavailable" }),
      options.timeoutMs ?? INTERACT_CAPTURE_TIMEOUT_MS,
    );
    windowRef.addEventListener("message", onMessage as EventListener);
    source.postMessage({ type: INTERACT_CAPTURE, requestId, mode }, "*");
  });
}
