/**
 * The `_meta` key a tool result carries a result view's answer under. Hosts
 * hand `_meta` to the view and not to the model.
 */
export const MCP_RESULT_VIEW_META_KEY = "agent-native/resultView" as const;

/** What the widget shell posts to the app page that draws the answer. */
export const MCP_RESULT_VIEW_MESSAGE_TYPE = "agentNative.resultView" as const;

/** What that page posts back to the shell. */
export const MCP_RESULT_VIEW_PAGE_MESSAGE_TYPE =
  "agentNative.resultViewPage" as const;

/** The value of `_meta[MCP_RESULT_VIEW_META_KEY]`. */
export interface McpResultViewAnswer {
  data: unknown;
  /** Part of `data` was cut to fit; the rest is in the app. */
  truncated?: boolean;
}

export interface McpResultViewState {
  /** `"empty"` when neither the result nor the read tool had an answer. */
  status: "loading" | "ready" | "empty";
  data?: unknown;
  truncated: boolean;
  /** The item's web link, or `""` when the result has none. */
  openUrl: string;
  openLabel: string;
}

export interface McpResultViewMessage {
  type: typeof MCP_RESULT_VIEW_MESSAGE_TYPE;
  data: McpResultViewState;
}

export interface McpResultViewPageMessage {
  type: typeof MCP_RESULT_VIEW_PAGE_MESSAGE_TYPE;
  data:
    | { kind: "ready" }
    | { kind: "height"; height: number }
    | { kind: "open"; url: string };
}
