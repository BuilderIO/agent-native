import {
  type ElementType,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import {
  MCP_RESULT_VIEW_MESSAGE_TYPE,
  MCP_RESULT_VIEW_PAGE_MESSAGE_TYPE,
  type McpResultViewMessage,
  type McpResultViewPageMessage,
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
   * Hosts accept it only from a click.
   */
  open: (() => void) | null;
}

const LOADING: McpResultViewState = {
  status: "loading",
  truncated: false,
  openUrl: "",
  openLabel: "",
};

/**
 * The window of the `embedApp()` shell around this page: this window itself
 * when the shell mounted the page in its own document, else the parent frame.
 * `null` when the page is open on its own.
 */
function shellWindow(): Window | null {
  if ((window as unknown as Record<string, unknown>)[EXTERNAL_EMBED_WINDOW_KEY])
    return window;
  return window.parent === window ? null : window.parent;
}

const subscribeToNothing = () => () => {};

/** `true` on the server, so a page renders its loading state first. */
function useHasShell(): boolean {
  return useSyncExternalStore(
    subscribeToNothing,
    () => shellWindow() !== null,
    () => true,
  );
}

function isResultViewMessage(
  message: unknown,
): message is McpResultViewMessage {
  return (
    typeof message === "object" &&
    message !== null &&
    "type" in message &&
    message.type === MCP_RESULT_VIEW_MESSAGE_TYPE
  );
}

function postToShell(data: McpResultViewPageMessage["data"]): void {
  const message: McpResultViewPageMessage = {
    type: MCP_RESULT_VIEW_PAGE_MESSAGE_TYPE,
    data,
  };
  shellWindow()?.postMessage(message, "*");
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
  const [state, setState] = useState(LOADING);
  const hasShell = useHasShell();

  useEffect(() => {
    const shell = shellWindow();
    if (!shell) return;
    const onMessage = (event: MessageEvent<unknown>) => {
      if (event.source !== shell || !isResultViewMessage(event.data)) return;
      setState(event.data.data);
    };
    window.addEventListener("message", onMessage);
    postToShell({ kind: "ready" });
    return () => window.removeEventListener("message", onMessage);
  }, []);

  const data = useMemo(
    () => (state.status === "ready" ? parse(state.data) : null),
    [state, parse],
  );
  const { openUrl } = state;
  const hasNothing = !hasShell || (state.status === "ready" && data === null);
  return {
    status: hasNothing ? "empty" : state.status,
    data,
    truncated: state.truncated,
    openLabel: state.openLabel,
    open: openUrl ? () => postToShell({ kind: "open", url: openUrl }) : null,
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
      if (height > 0) postToShell({ kind: "height", height });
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
  if (!shellWindow()) return;
  event.preventDefault();
  postToShell({ kind: "open", url: link.href });
}
