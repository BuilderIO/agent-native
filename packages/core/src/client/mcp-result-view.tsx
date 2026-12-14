import {
  type ElementType,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useSyncExternalStore,
} from "react";

import { fitResultViewData } from "../shared/mcp-result-view-fit.js";
import {
  MCP_RESULT_VIEW_HELLO_TYPE,
  MCP_RESULT_VIEW_NONCE_PARAM,
  MCP_RESULT_VIEW_READY_TYPE,
  type McpResultViewReady,
  type McpResultViewRequest,
  type McpResultViewState,
} from "../shared/mcp-result-view.js";
import { EXTERNAL_EMBED_WINDOW_KEY } from "../shared/route-chunk-recovery-bootstrap.js";

export interface McpResultViewResult<T> {
  /**
   * `"empty"` when the host passed no answer, when `parse` refused it, or when
   * the page is open on its own.
   */
  status: "loading" | "ready" | "empty";
  data: T | null;
  /** The answer was cut to fit: say the rest is in the app. */
  truncated: boolean;
  openLabel: string;
  /**
   * Opens the item in the user's browser, or `null` when there is no link.
   * Call it while handling the user's click: from anywhere else, a script's
   * `.click()` included, it opens nothing.
   */
  open: (() => void) | null;
}

const LOADING: McpResultViewState = {
  status: "loading",
  truncated: false,
  openUrl: "",
  openLabel: "",
};
const EMPTY: McpResultViewState = { ...LOADING, status: "empty" };

/**
 * The page's one connection to the `embedApp()` shell around it. Every
 * component on the page reads the same answer from it.
 */
let state = LOADING;
let port: MessagePort | null = null;
let lastHeight = 0;
const listeners = new Set<() => void>();

function setState(next: McpResultViewState): void {
  state = next;
  for (const listener of listeners) listener();
}

/**
 * The nonce the shell put in this page's URL. The frame's name keeps it through
 * a followed `#heading` link, which replaces the fragment, and a reload after
 * that. A sandboxed frame has no session storage.
 */
function frameNonce(): string {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  const nonce = fragment.get(MCP_RESULT_VIEW_NONCE_PARAM);
  if (nonce) window.name = `${MCP_RESULT_VIEW_NONCE_PARAM}=${nonce}`;
  const kept = new URLSearchParams(window.name);
  return kept.get(MCP_RESULT_VIEW_NONCE_PARAM) ?? "";
}

/**
 * The window of the shell: this window itself when the shell mounted the page
 * in its own document, else the parent frame that put its nonce in this page's
 * URL. `null` when the page is open on its own or another site frames it.
 */
function shellWindow(): Window | null {
  if ((window as unknown as Record<string, unknown>)[EXTERNAL_EMBED_WINDOW_KEY])
    return window;
  if (window.parent === window) return null;
  return frameNonce() ? window.parent : null;
}

function isShellMessage(message: unknown): message is McpResultViewState {
  return (
    typeof message === "object" &&
    message !== null &&
    "status" in message &&
    (message.status === "loading" ||
      message.status === "empty" ||
      (message.status === "ready" && "data" in message)) &&
    "truncated" in message &&
    typeof message.truncated === "boolean" &&
    "openUrl" in message &&
    typeof message.openUrl === "string" &&
    "openLabel" in message &&
    typeof message.openLabel === "string"
  );
}

/**
 * The read tool answers with its whole result, so the page cuts what it draws
 * to the size the server cuts the first answer to.
 */
function fitted(message: McpResultViewState): McpResultViewState {
  if (message.status !== "ready") return message;
  try {
    const answer = fitResultViewData(message.data);
    if (!answer) return { ...message, status: "empty" };
    return {
      ...message,
      data: answer.data,
      truncated: message.truncated || answer.truncated === true,
    };
  } catch (error) {
    console.warn("[agent-native] the result view's answer is unusable", error);
    return { ...message, status: "empty" };
  }
}

function postToShell(request: McpResultViewRequest): void {
  port?.postMessage(request);
}

/** Opens nothing unless the browser is handling the user's own click. */
function openFromClick(url: string): void {
  const event = window.event;
  if (event?.type !== "click" || !event.isTrusted) return;
  postToShell({ kind: "open", url });
}

function reportHeight(height: number): void {
  lastHeight = height;
  postToShell({ kind: "height", height });
}

/** Sends the shell one end of a new channel, the only way it answers. */
function openPort(shell: Window): void {
  port?.close();
  const channel = new MessageChannel();
  port = channel.port1;
  port.onmessage = ({ data }: MessageEvent<unknown>) => {
    if (isShellMessage(data)) setState(fitted(data));
  };
  const ready: McpResultViewReady = {
    type: MCP_RESULT_VIEW_READY_TYPE,
    nonce: frameNonce(),
  };
  shell.postMessage(ready, "*", [channel.port2]);
  if (lastHeight > 0) reportHeight(lastHeight);
}

function onWindowMessage(event: MessageEvent<unknown>): void {
  const shell = shellWindow();
  const message = event.data;
  if (
    shell &&
    event.source === shell &&
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === MCP_RESULT_VIEW_HELLO_TYPE
  ) {
    openPort(shell);
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) {
    const shell = shellWindow();
    if (shell) {
      window.addEventListener("message", onWindowMessage);
      openPort(shell);
    } else {
      setState(EMPTY);
    }
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    window.removeEventListener("message", onWindowMessage);
    port?.close();
    port = null;
    state = LOADING;
    lastHeight = 0;
  };
}

/**
 * The tool's own answer, for a page that `embedApp({ source: "result" })`
 * loads. `parse` checks it and returns `null` for a shape it doesn't know: any
 * site can frame a public page, so the answer is untrusted input. Define
 * `parse` outside the component.
 */
export function useMcpResultView<T>(
  parse: (data: unknown) => T | null,
): McpResultViewResult<T> {
  const current = useSyncExternalStore(
    subscribe,
    () => state,
    () => LOADING,
  );
  const data = useMemo(
    () => (current.status === "ready" ? parse(current.data) : null),
    [current, parse],
  );
  const { openUrl } = current;
  return {
    status:
      current.status === "ready" && data === null ? "empty" : current.status,
    data,
    truncated: current.truncated,
    openLabel: current.openLabel,
    open: openUrl ? () => openFromClick(openUrl) : null,
  };
}

export interface McpResultViewProps<T> {
  parse: (data: unknown) => T | null;
  /** The app's own button component, for the one Open button. */
  openButton: ElementType<{ onClick: () => void; children: ReactNode }>;
  /** Shown when there is no answer to draw. */
  empty: ReactNode;
  loading?: ReactNode;
  children: (view: { data: T; truncated: boolean }) => ReactNode;
}

/**
 * Draws one piece of the app from a tool's answer, read-only, with one Open
 * button under it. The view is as tall as the piece, up to the `height` given
 * to `embedApp()`; a taller piece scrolls above the button.
 */
export function McpResultView<T>({
  parse,
  openButton: OpenButton,
  empty,
  loading = null,
  children,
}: McpResultViewProps<T>) {
  const { status, data, truncated, openLabel, open } = useMcpResultView(parse);
  const pieceRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLDivElement>(null);
  const hasOpenButton = open !== null;

  useEffect(() => {
    const parts = [pieceRef.current, footerRef.current].filter(
      (part): part is HTMLDivElement => part !== null,
    );
    const observer = new ResizeObserver(() => {
      const height = parts.reduce((sum, part) => sum + part.offsetHeight, 0);
      if (height > 0) reportHeight(height);
    });
    for (const part of parts) observer.observe(part);
    return () => observer.disconnect();
  }, [hasOpenButton]);

  return (
    <div
      style={{ display: "flex", flexDirection: "column", maxHeight: "100dvh" }}
    >
      <div
        style={{ flex: "1 1 auto", minHeight: 0, overflowY: "auto" }}
        onClickCapture={openLinkInBrowser}
      >
        <div ref={pieceRef} style={{ display: "flow-root" }}>
          {status === "loading"
            ? loading
            : data === null
              ? empty
              : children({ data, truncated })}
        </div>
      </div>
      {open ? (
        <div
          ref={footerRef}
          style={{
            display: "flex",
            flex: "none",
            justifyContent: "flex-end",
            padding: 12,
          }}
        >
          <OpenButton onClick={open}>{openLabel}</OpenButton>
        </div>
      ) : null}
    </div>
  );
}

/** A link followed inside the frame would replace the view with that page. */
function openLinkInBrowser(event: MouseEvent<HTMLDivElement>): void {
  const link =
    event.target instanceof Element ? event.target.closest("a[href]") : null;
  if (!(link instanceof HTMLAnchorElement)) return;
  if (link.getAttribute("href")?.startsWith("#")) return;
  if (link.protocol !== "https:" && link.protocol !== "http:") return;
  if (!port) return;
  event.preventDefault();
  openFromClick(link.href);
}
