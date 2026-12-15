import { isStandaloneHttpUrl } from "@shared/html-content";
import {
  INTERACT_CAPTURE,
  INTERACT_CAPTURE_RESULT,
  parseInteractCaptureResult,
  type InteractCaptureMode,
  type InteractCaptureResult,
} from "@shared/interact-capture";

const INTERACT_FRAME_SELECTOR = [
  'iframe[data-an-prototype-preview][data-design-source-type="inline"][srcdoc]',
  'iframe[data-an-prototype-preview][data-design-source-type="localhost"][src]',
  'iframe[data-an-prototype-preview][data-design-source-type="fusion"][src]',
].join(",");

export type InteractCaptureSupport =
  | "supported"
  | "connecting"
  | "url-page"
  | "no-screen";

export function isRunningAppScreen(
  screen: { sourceType?: string } | null | undefined,
): boolean {
  return screen?.sourceType === "localhost" || screen?.sourceType === "fusion";
}

export function interactCaptureSupport(
  screen: { sourceType?: string; content?: string } | null | undefined,
  bridgeReady: boolean,
): InteractCaptureSupport {
  if (!screen) return "no-screen";
  if (isRunningAppScreen(screen)) {
    return bridgeReady ? "supported" : "connecting";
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

export function isRunningAppFrame(frame: HTMLIFrameElement): boolean {
  return !frame.hasAttribute("srcdoc");
}

function expectedFrameOrigin(frame: HTMLIFrameElement): string | null {
  if (!isRunningAppFrame(frame)) return null;
  try {
    return new URL(frame.getAttribute("src") ?? "", window.location.href)
      .origin;
    // coercion-ok: a frame without a parseable address can be trusted by no origin, so callers refuse its messages.
  } catch {
    return "";
  }
}

export function interactFrames(
  documentRef: Pick<Document, "querySelectorAll"> = document,
): HTMLIFrameElement[] {
  return Array.from(
    documentRef.querySelectorAll<HTMLIFrameElement>(INTERACT_FRAME_SELECTOR),
  );
}

export function interactFrameForScreen(
  screenId: string,
  documentRef: Pick<Document, "querySelectorAll"> = document,
): HTMLIFrameElement | null {
  return (
    interactFrames(documentRef).find(
      (frame) => frame.getAttribute("data-screen-iframe-id") === screenId,
    ) ?? null
  );
}

export function isInteractFrame(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLIFrameElement &&
    target.matches(INTERACT_FRAME_SELECTOR)
  );
}

export function interactFrameForMessage(
  event: Pick<MessageEvent, "source" | "origin">,
  documentRef: Pick<Document, "querySelectorAll"> = document,
): HTMLIFrameElement | null {
  if (!event.source) return null;
  const frame = interactFrames(documentRef).find(
    (candidate) => candidate.contentWindow === event.source,
  );
  if (!frame) return null;
  const origin = expectedFrameOrigin(frame);
  if (origin !== null && event.origin !== origin) return null;
  return frame;
}

export function postToInteractFrame(
  frame: HTMLIFrameElement,
  message: Record<string, unknown>,
): boolean {
  const target = frame.contentWindow;
  if (!target) return false;
  const origin = expectedFrameOrigin(frame);
  if (origin === "") return false;
  target.postMessage(message, origin ?? "*");
  return true;
}

let nextCaptureRequestId = 1;

export const INTERACT_CAPTURE_TIMEOUT_MS = 15_000;
export const INTERACT_INLINE_CAPTURE_TIMEOUT_MS = 30_000;

export function requestInteractCapture(
  frame: HTMLIFrameElement,
  mode: InteractCaptureMode,
  options: {
    inlineResources?: boolean;
    codeLocations?: boolean;
    timeoutMs?: number;
    windowRef?: Pick<Window, "addEventListener" | "removeEventListener">;
  } = {},
): Promise<InteractCaptureResult> {
  const windowRef = options.windowRef ?? window;
  const requestId = nextCaptureRequestId++;
  const inlineResources = options.inlineResources === true;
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
      const origin = expectedFrameOrigin(frame);
      if (origin !== null && event.origin !== origin) return;
      const data = event.data as Record<string, unknown> | null;
      if (!data || data.type !== INTERACT_CAPTURE_RESULT) return;
      if (data.requestId !== requestId) return;
      finish(parseInteractCaptureResult(data));
    };
    const timer = window.setTimeout(
      () => finish({ ok: false, reason: "snapshot-unavailable" }),
      options.timeoutMs ??
        (inlineResources
          ? INTERACT_INLINE_CAPTURE_TIMEOUT_MS
          : INTERACT_CAPTURE_TIMEOUT_MS),
    );
    windowRef.addEventListener("message", onMessage as EventListener);
    if (
      !postToInteractFrame(frame, {
        type: INTERACT_CAPTURE,
        requestId,
        mode,
        ...(inlineResources ? { inlineResources: true } : {}),
        ...(options.codeLocations ? { codeLocations: true } : {}),
      })
    ) {
      finish({ ok: false, reason: "snapshot-unavailable" });
    }
  });
}
