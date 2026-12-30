/**
 * The `_meta` key a tool result carries a result view's answer under. Hosts
 * hand `_meta` to the view and not to the model.
 */
export const MCP_RESULT_VIEW_META_KEY = "agent-native/resultView" as const;

/**
 * The URL fragment parameter the widget shell gives the page in its frame. The
 * page sends the value back, so a frame that moved to another site can't pass
 * for it.
 */
export const MCP_RESULT_VIEW_NONCE_PARAM = "agent-native-result-view" as const;

/** The shell's one window message to its frame: say ready. Holds no answer. */
export const MCP_RESULT_VIEW_HELLO_TYPE =
  "agentNative.resultViewHello" as const;

/**
 * The page's one window message to the shell. It carries a `MessagePort`, and
 * everything else travels over that port.
 */
export const MCP_RESULT_VIEW_READY_TYPE =
  "agentNative.resultViewReady" as const;

/** The value of `_meta[MCP_RESULT_VIEW_META_KEY]`. */
export interface McpResultViewAnswer {
  data: unknown;
  /** Part of `data` was cut to fit; the rest is in the app. */
  truncated?: boolean;
}

/** What the shell sends the page over the port. */
export interface McpResultViewState {
  /** `"empty"` when neither the result nor the read tool had an answer. */
  status: "loading" | "ready" | "empty";
  data?: unknown;
  truncated: boolean;
  /** The item's web link, or `""` when the result has none. */
  openUrl: string;
  openLabel: string;
}

export interface McpResultViewReady {
  type: typeof MCP_RESULT_VIEW_READY_TYPE;
  nonce: string;
}

/** What the page sends the shell over the port. */
export type McpResultViewRequest =
  | { kind: "height"; height: number }
  | { kind: "open"; url: string };
