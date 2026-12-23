import type {
  ActionMcpAppResourceConfig,
  ActionMcpAppResultView,
  ActionMcpAppResultViewRead,
} from "../action.js";
import { AGENT_NATIVE_OPEN_PATH } from "../shared/agent-sidebar-url.js";
import {
  FETCH_TRANSPORT_CHANGED_EVENT,
  FETCH_TRANSPORT_SYMBOL_KEY,
  EMBED_SESSION_RENEWAL_WINDOW_KEY,
  MCP_APP_CHAT_BRIDGE_QUERY_PARAM,
} from "../shared/embed-auth.js";
import {
  MCP_APP_HOST_FILL_ATTRIBUTE,
  MCP_APP_PANE_FILL_MAX_HEIGHT,
} from "../shared/mcp-app-display.js";
import { MCP_APP_EMBED_BASE_PATH_RESOLVER_SOURCE } from "../shared/mcp-app-widget-embed-source.js";
import {
  EMBED_TOKEN_STORAGE_KEY,
  MCP_CHAT_BRIDGE_STORAGE_KEY,
} from "../shared/mcp-app-widget-embed.js";
import { EXTERNAL_EMBED_WINDOW_KEY } from "../shared/route-chunk-recovery-bootstrap.js";
import { HIDDEN_EMBED_URL } from "./embed-redaction.js";
import {
  RESULT_VIEW_INITIAL_HEIGHT,
  RESULT_VIEW_MIN_HEIGHT,
  RESULT_VIEW_SHELL_STYLE,
  resultViewShellScript,
} from "./result-view-shell.js";

const MCP_APP_IMPORT =
  "https://esm.sh/@modelcontextprotocol/ext-apps@1.7.5/app-with-deps";

export const MCP_APP_REQUEST_ORIGIN_CSP_SOURCE = "$requestOrigin";
const MCP_APP_WRAPPER_CHROME_HEIGHT = 44;
const EMBED_REQUEST_FAILURES_WINDOW_KEY = "__agentNativeEmbedRequestFailures";
const MCP_APP_INLINE_LAUNCHER_HEIGHT = 56;
export const DEFAULT_MCP_APP_SHELL_HEIGHT = 560;
export const DEFAULT_MCP_APP_VIEWPORT_HEIGHT =
  DEFAULT_MCP_APP_SHELL_HEIGHT - MCP_APP_WRAPPER_CHROME_HEIGHT;

export interface EmbedAppOptions {
  title?: string;
  description?: string;
  iframeTitle?: string;
  openLabel?: string;
  embedByDefault?: boolean;
  startToolName?: string;
  connectDomains?: string[];
  resourceDomains?: string[];
  baseUriDomains?: string[];
  frameDomains?: string[];
  height?: number;
  /**
   * `"fullscreen"` (the default) is the whole app: Claude opens it in its side
   * panel, and a ChatGPT directory widget shows a launcher that fills the pane
   * once opened. `"inline"` is one piece of the app, such as a clip's player or
   * one chart: it stays in the chat at its own `height`, with the Open button
   * for the rest. A read-only action may only show a piece (see
   * mcp-read-app-views.spec.ts).
   */
  display?: EmbedAppDisplay;
  /** `"result"` takes `EmbedResultViewOptions` instead. */
  source?: "app";
}

/**
 * A view that draws the tool's own answer and never starts a sign-in: one
 * read-only piece of the app at its own height, with one Open button.
 */
export interface EmbedResultViewOptions extends Omit<
  EmbedAppOptions,
  "source" | "display" | "embedByDefault" | "startToolName"
> {
  source: "result";
  /**
   * The app's public route that draws the answer with
   * `@agent-native/core/client/mcp-result-view`, such as `/view/page`. It must
   * answer signed out and hold no data of its own.
   */
  route: string;
  data: ActionMcpAppResultView["data"];
  read?: ActionMcpAppResultViewRead;
}

export type EmbedAppDisplay = "fullscreen" | "inline";

/** What `embedApp()` asks the host for when `display` is left out. */
export const DEFAULT_EMBED_APP_DISPLAY: EmbedAppDisplay = "fullscreen";

function attr(value: string | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function embedApp(
  options: EmbedAppOptions | EmbedResultViewOptions = {},
): ActionMcpAppResourceConfig {
  if (options.source !== "result") return embedShell(options);
  const { source: _source, route, data, read, ...appOptions } = options;
  if (!route.startsWith("/") || route.startsWith("//")) {
    throw new Error(
      `embedApp({ source: "result" }) needs an app route that starts with one "/", not "${route}".`,
    );
  }
  return {
    ...embedShell({ ...appOptions, display: "inline" }, { route, read }),
    requiresEmbedSession: false,
    resultView: {
      data,
      ...(read ? { read } : {}),
      directoryResource: embedShell(appOptions),
    },
  };
}

function embedShell(
  options: Omit<EmbedAppOptions, "source">,
  resultView?: {
    route: string;
    read: ActionMcpAppResultViewRead | undefined;
  },
): ActionMcpAppResourceConfig {
  const inResultView = (code: string) => (resultView ? code : "");
  const inAppView = (code: string) => (resultView ? "" : code);
  const title = options.title ?? "Open app";
  const iframeTitle = options.iframeTitle ?? "Agent-Native app";
  const openLabel = options.openLabel ?? "Open in app";
  const startToolName = options.startToolName ?? "create_embed_session";
  const embedByDefault = options.embedByDefault !== false;
  const display = options.display ?? DEFAULT_EMBED_APP_DISPLAY;
  const minHeight = resultView ? RESULT_VIEW_MIN_HEIGHT : 320;
  const height = Math.max(
    minHeight,
    Math.min(900, options.height ?? DEFAULT_MCP_APP_SHELL_HEIGHT),
  );
  const openUrlFromResult = resultView
    ? "resultViewOpenUrlFrom(data)"
    : "openLinkFrom(params, data)";
  const chromeHeight = resultView ? 0 : MCP_APP_WRAPPER_CHROME_HEIGHT;
  const viewportHeight = height - chromeHeight;
  const frameDomains = [
    MCP_APP_REQUEST_ORIGIN_CSP_SOURCE,
    ...(options.frameDomains ?? []),
  ];

  return {
    title,
    requiresEmbedSession: true,
    // Claude reads this from the resources/read content item and moves the
    // view to its side panel; hosts that do not know the field ignore it.
    ...(display === "fullscreen"
      ? { _meta: { ui: { preferredDisplayMode: "fullscreen" } } }
      : {}),
    ...(options.description ? { description: options.description } : {}),
    html: (ctx) => {
      const remoteBridgeFallbackEnabled = ctx.catalogMode !== "directory";
      const fillsPane =
        display === "fullscreen" && ctx.catalogMode === "directory";
      let resultViewScript = "";
      if (resultView) {
        if (!ctx.requestOrigin) {
          throw new Error(
            `The result view of ${ctx.actionName} needs the app's origin.`,
          );
        }
        resultViewScript = resultViewShellScript({
          src: `${ctx.requestOrigin}${ctx.basePath ?? ""}${resultView.route}`,
          openUrl: `${ctx.requestOrigin}${ctx.basePath ?? ""}${ctx.resultView?.openPath ?? AGENT_NATIVE_OPEN_PATH}`,
          openLabel,
          read: ctx.resultView?.canRead === false ? undefined : resultView.read,
        });
      }
      return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <style>
    :root { color-scheme: light dark; font-family: ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; background: Canvas; color: CanvasText; --agent-native-shell-height: ${height}px; --agent-native-viewport-height: ${viewportHeight}px; }
    * { box-sizing: border-box; }
    body { margin: 0; }
    .shell { display: grid; gap: 8px; min-height: var(--agent-native-shell-height); padding: 0; }
    .bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 36px; padding: 6px 8px; border-bottom: 1px solid color-mix(in srgb, CanvasText 12%, Canvas); }
    .title { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; font-weight: 700; color: color-mix(in srgb, CanvasText 72%, Canvas); }
    .actions { display: flex; align-items: center; gap: 6px; }
    button { min-height: 28px; border: 1px solid color-mix(in srgb, CanvasText 14%, Canvas); border-radius: 7px; background: Canvas; color: CanvasText; cursor: pointer; font: inherit; font-size: 12px; font-weight: 700; padding: 0 9px; }
    button.primary { min-height: 32px; padding: 0 14px; background: CanvasText; color: Canvas; border-color: CanvasText; }
    button.primary:hover:not(:disabled) { background: color-mix(in srgb, CanvasText 86%, Canvas); }
    button:disabled { opacity: .55; cursor: default; }
    .stage { position: relative; min-height: var(--agent-native-viewport-height); }
    iframe { display: block; width: 100%; height: var(--agent-native-viewport-height); border: 0; background: Canvas; }
    .message { display: grid; place-items: center; min-height: var(--agent-native-viewport-height); padding: 18px; color: color-mix(in srgb, CanvasText 62%, Canvas); font-size: 13px; line-height: 1.45; text-align: center; }
    .fallback { display: grid; align-content: center; justify-items: center; gap: 12px; min-height: var(--agent-native-viewport-height); padding: 24px; background: Canvas; color: CanvasText; text-align: center; }
    .fallback-overlay { position: absolute; inset: 0; z-index: 2; display: grid; align-items: start; justify-items: end; padding: 12px; pointer-events: none; }
    .fallback-overlay .fallback { width: min(100%, 560px); min-height: 0; border: 1px solid color-mix(in srgb, CanvasText 18%, Canvas); border-radius: 9px; background: color-mix(in srgb, Canvas 96%, transparent); box-shadow: 0 8px 24px color-mix(in srgb, CanvasText 16%, transparent); pointer-events: auto; }
    .fallback-title { max-width: 440px; font-size: 14px; font-weight: 700; }
    .fallback-copy { max-width: 520px; color: color-mix(in srgb, CanvasText 64%, Canvas); font-size: 13px; line-height: 1.45; }
    .fallback-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; }
    .fallback-url { max-width: min(560px, 100%); overflow-wrap: anywhere; color: color-mix(in srgb, CanvasText 76%, Canvas); font-size: 12px; }
    body[data-catalog-mode="directory"][data-widget-mode="inline"] .shell { display: flex; align-items: center; height: ${MCP_APP_INLINE_LAUNCHER_HEIGHT}px; min-height: ${MCP_APP_INLINE_LAUNCHER_HEIGHT}px; max-height: ${MCP_APP_INLINE_LAUNCHER_HEIGHT}px; overflow: hidden; }
    body[data-catalog-mode="directory"][data-widget-mode="inline"] .bar { width: 100%; height: ${MCP_APP_INLINE_LAUNCHER_HEIGHT}px; min-height: ${MCP_APP_INLINE_LAUNCHER_HEIGHT}px; padding: 0 12px; border: 0; }
    body[data-catalog-mode="directory"][data-widget-mode="inline"] [data-display] { display: none !important; }
    body[data-catalog-mode="directory"][data-widget-mode="inline"] .stage { display: none; }
    html[${MCP_APP_HOST_FILL_ATTRIBUTE}], html[${MCP_APP_HOST_FILL_ATTRIBUTE}] body { height: 100%; }
    html[${MCP_APP_HOST_FILL_ATTRIBUTE}] .shell { display: flex; flex-direction: column; gap: 0; height: 100vh; height: 100dvh; min-height: 0; }
    html[${MCP_APP_HOST_FILL_ATTRIBUTE}] .bar { display: none; }
    html[${MCP_APP_HOST_FILL_ATTRIBUTE}] .stage { flex: 1 1 auto; min-height: 0; }
    html[${MCP_APP_HOST_FILL_ATTRIBUTE}] iframe, html[${MCP_APP_HOST_FILL_ATTRIBUTE}] .message, html[${MCP_APP_HOST_FILL_ATTRIBUTE}] .fallback { height: 100% !important; min-height: 0; }
${inResultView(RESULT_VIEW_SHELL_STYLE)}  </style>
</head>
<body
  data-app-title="${attr(title)}"
  data-iframe-title="${attr(iframeTitle)}"
  data-open-label="${attr(openLabel)}"${inAppView(`
  data-start-tool="${attr(ctx.startToolName ?? startToolName)}"`)}
  data-catalog-mode="${attr(ctx.catalogMode)}"
  data-widget-mode="${fillsPane ? "inline" : "content"}"
  data-embed-default="${embedByDefault ? "1" : "0"}"
>
  <main class="shell">
    <div class="bar">
      <div class="title" data-title-label>${attr(title)}</div>
      <div class="actions">
        <button type="button" data-display hidden disabled>Fullscreen</button>
        <button type="button" data-open disabled>${attr(openLabel)}</button>
      </div>
    </div>
    <section class="stage" data-stage>
      <div class="message">Preparing app</div>
    </section>
  </main>
  <script>
    (async () => {
    const body = document.body;
    const stage = document.querySelector("[data-stage]");
    const titleEl = document.querySelector("[data-title-label]");
    const openButton = document.querySelector("[data-open]");
    const displayButton = document.querySelector("[data-display]");${inAppView(`
    const startTool = body.dataset.startTool || "create_embed_session";`)}
    const embedByDefault = body.dataset.embedDefault !== "0";
    const chatBridgeParam = ${JSON.stringify(MCP_APP_CHAT_BRIDGE_QUERY_PARAM)};
    const hiddenEmbedUrl = ${JSON.stringify(HIDDEN_EMBED_URL)};
    const defaultIntrinsicHeight = ${height};
    const chromeHeight = ${chromeHeight};
    const hostFillAttribute = ${JSON.stringify(MCP_APP_HOST_FILL_ATTRIBUTE)};
    const fillsPane = ${fillsPane};
    const paneFillMaxHeight = ${MCP_APP_PANE_FILL_MAX_HEIGHT};
    const frameReadyMessageDelays = [0, 200, 500, 1500, 3000, 7000, 15000, 30000];
    const frameReadyTimeoutMs = 45000;
    const frameLoadTimeoutMs = 45000;
    const maxEmbedSessionRefreshAttempts = 2;
    const defaultOpenAiBridgeWaitMs = 200;
    const chatGptOpenAiBridgeWaitMs = 5000;
    const openAiBridgePollMs = 50;
    const nativeBridgeInitializeTimeoutMs = 5000;
    const nativeBridgeRequestTimeoutMs = 30000;
    const wrapperRequestTimeoutMs = 5000;
    let app = null;
    let appConnectPromise = null;
    let openAiBridge = null;
    let lastOpenAiSyncSignature = null;
    let wrapperRequestId = 0;
    let hostChatQueue = Promise.resolve();
    const wrapperRequests = new Map();
    const hostChatRequests = new Map();
    let toolInput = {};
    let toolResultData = {};
    let toolResponseMetadata = {};
    let openUrl = "";
    let openStartUrl = "";
    // Start URLs are single use. The host replays a saved one on every re-sync,
    // so remember which one the server has already refused.
    let spentStartUrl = "";
    let activeEmbedSessionTicket = "";
    let startedFor = "";
    let appFrame = null;
    let appFrameReady = false;
    let appFrameReadyTimer = null;
    let appFrameLoadTimer = null;
    let lastFrameSrc = "";
    const appFrameDocumentState = { loadGeneration: 0 };
    let embedSessionRefreshAttempts = 0;
    let reportedContentHeight = ${resultView ? RESULT_VIEW_INITIAL_HEIGHT : 0};
    let directoryWidgetOpenRequested = false;
    let lastHostDisplayMode = "";

    function esc(value) {
      return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
    }

    function parseJson(value, fallback) {
      if (value && typeof value === "object") return value;
      if (typeof value !== "string" || !value.trim()) return fallback;
      try { return JSON.parse(value); } catch { return fallback; }
    }

    function objectValue(value) {
      return value && typeof value === "object" && !Array.isArray(value)
        ? value
        : {};
    }

    function finiteNumber(value) {
      return typeof value === "number" && Number.isFinite(value) && value > 0
        ? value
        : null;
    }

    function contextMaxHeight(context) {
      if (!context || typeof context !== "object") return null;
      return finiteNumber(context.maxHeight) ||
        finiteNumber(context.containerDimensions && context.containerDimensions.maxHeight);
    }

    // Keep in sync with mcpAppHostFillsContainer (shared/mcp-app-display.ts);
    // embed-app.spec.ts runs both over the same table.
    function hostFillsContainer(context) {
      const record = objectValue(context);
      const dimensions = objectValue(record.containerDimensions);
      const fixedHeight = dimensions.height;
      if (typeof fixedHeight === "number" && Number.isFinite(fixedHeight) && fixedHeight > 0) {
        return true;
      }
      return record.displayMode === "fullscreen" || record.displayMode === "pip";
    }

    function isCompactDirectoryWidget() {
      return fillsPane && body.dataset.widgetMode === "inline";
    }

    function updateDirectoryWidgetLayout() {
      if (!fillsPane) return false;
      const context = hostState().context || {};
      const displayMode = context.displayMode;
      if (displayMode === "inline" && lastHostDisplayMode === "fullscreen") {
        directoryWidgetOpenRequested = false;
      }
      if (typeof displayMode === "string") {
        lastHostDisplayMode = displayMode;
      }
      const inline =
        !directoryWidgetOpenRequested &&
        (displayMode === undefined || displayMode === "inline");
      body.dataset.widgetMode = inline ? "inline" : "pane";
      return inline;
    }

    // A fullscreen view or fixed-height container sizes the frame itself, so
    // the shell fills it with CSS and never reports a height. An inline card is
    // the opposite: the host follows the height reported here, so filling the
    // frame would feed its own size back into it. Never derive the height from
    // the frame's innerHeight. A directory widget fills with CSS in both cases;
    // only the host-sized one still reports (see paneFillHeight).
    function applyHostFillMode() {
      const context = hostState().context || {};
      const hostFill = hostFillsContainer(context);
      const compactInline = isCompactDirectoryWidget();
      const root = document.documentElement;
      if (compactInline) {
        root.removeAttribute(hostFillAttribute);
        if (appFrame) appFrame.style.height = "";
      } else if (hostFill || fillsPane) {
        root.setAttribute(hostFillAttribute, "1");
        if (appFrame) appFrame.style.height = "";
      } else {
        root.removeAttribute(hostFillAttribute);
      }
      body.dataset.hostFill = hostFill ? "1" : "0";
      body.dataset.paneFill = fillsPane && !hostFill && !compactInline ? "1" : "0";
      body.dataset.hostDisplayMode = typeof context.displayMode === "string" ? context.displayMode : "";
      return hostFill;
    }

    // Codex and ChatGPT side panes size the widget frame only from the height
    // reported here, and their containerDimensions are a { maxHeight } hint
    // (about 360 inline on Codex), not the pane's height. A content-sized
    // report leaves the pane's own background showing under the frame, so a
    // directory widget reports the most height the viewer's screen can show and
    // lets the host clamp it to the pane. It is a constant of the viewer, never
    // of the frame or the content, so it cannot feed back into itself.
    function paneFillHeight(context) {
      const screenHeight = finiteNumber(window.screen && window.screen.availHeight) || 0;
      const hostMaxHeight = contextMaxHeight(context) || 0;
      // The configured height is only a fallback: as a floor it would push the
      // frame past a pane shorter than it.
      const height = screenHeight
        ? Math.max(screenHeight, hostMaxHeight)
        : Math.max(defaultIntrinsicHeight, hostMaxHeight);
      return Math.floor(Math.min(paneFillMaxHeight, height));
    }

    // The app document lifts its inline-card height clamp when the host owns
    // the frame's height; in a pane the shell owns it, so tell the app so.
    function hostStateForApp() {
      const state = hostState();
      if (
        !fillsPane ||
        isCompactDirectoryWidget() ||
        hostFillsContainer(state.context)
      ) {
        return state;
      }
      const context = objectValue(state.context);
      return {
        ...state,
        context: {
          ...context,
          containerDimensions: {
            ...objectValue(context.containerDimensions),
            height: paneFillHeight(context)
          }
        }
      };
    }

    function visibleIntrinsicHeight() {
      const context = hostState().context || {};
      const hostMaxHeight = contextMaxHeight(context);
      // Size to the app-reported content height (the shell can't measure the
      // cross-origin frame). Don't clamp to the host maxHeight — on Codex it's a
      // small inline hint (~360) that clips the plan; applyIntrinsicHeight still
      // caps at defaultIntrinsicHeight.
      if (reportedContentHeight > 0) {
        return Math.floor(reportedContentHeight + chromeHeight);
      }
      if (hostMaxHeight) return Math.floor(hostMaxHeight);
      // No host maxHeight and no content height yet: use the CONFIGURED height,
      // never window.innerHeight. Echoing the iframe's own size pins us to the
      // current frame height (circular) and locks the embed at the cap forever.
      return Math.floor(defaultIntrinsicHeight);
    }

    function applyIntrinsicHeight(nextHeight) {
      const boundedHeight = Math.min(
        defaultIntrinsicHeight,
        Math.floor(nextHeight || defaultIntrinsicHeight)
      );
      const height = Math.max(${minHeight}, boundedHeight);
      const viewportHeight = Math.max(0, height - chromeHeight);
      document.documentElement.style.setProperty("--agent-native-shell-height", height + "px");
      document.documentElement.style.setProperty("--agent-native-viewport-height", viewportHeight + "px");
      if (appFrame) appFrame.style.height = viewportHeight + "px";
      return height;
    }

    function parseToolResult(params) {
      if (!params) return {};
      if (params.result && typeof params.result === "object") {
        return parseToolResult(params.result);
      }
      if (params.toolResult && typeof params.toolResult === "object") {
        return parseToolResult(params.toolResult);
      }
      if (params.structuredContent && typeof params.structuredContent === "object") {
        return params.structuredContent;
      }
      const parts = Array.isArray(params.content) ? params.content : [];
      const textPart = parts.find((part) => part && part.type === "text" && typeof part.text === "string");
      const text = textPart ? textPart.text : "";
      if (params.isError && typeof text === "string" && text.trim()) {
        return { error: text.trim() };
      }
      return parseJson(text, {});
    }

    function metadataRecord(value) {
      const meta = value && typeof value === "object" && !Array.isArray(value)
        ? value._meta
        : null;
      return meta && typeof meta === "object" && !Array.isArray(meta)
        ? meta
        : null;
    }

    function toolResultMeta(params) {
      if (!params || typeof params !== "object") return {};
      const direct = metadataRecord(params);
      if (direct) {
        const mcpToolResult = direct.mcp_tool_result;
        const mcpMeta = metadataRecord(mcpToolResult);
        return mcpMeta || direct;
      }
      if (params.result && typeof params.result === "object") {
        return toolResultMeta(params.result);
      }
      if (params.toolResult && typeof params.toolResult === "object") {
        return toolResultMeta(params.toolResult);
      }
      return {};
    }

    function openLinkRecordFrom(value) {
      return value && typeof value === "object" && !Array.isArray(value)
        ? value
        : {};
    }

    function openLinkWebUrlFrom(value) {
      const record = openLinkRecordFrom(value);
      return typeof record.webUrl === "string" ? record.webUrl : "";
    }

    // A field whose embed URL MCP hid holds the placeholder, which opens nothing.
    function firstNonEmbedStartUrl(values) {
      for (const value of values) {
        if (value === hiddenEmbedUrl || isEmbedStartUrl(value)) continue;
        const url = webUrl(value);
        if (url) return url;
      }
      return "";
    }

    function firstEmbedStartUrl(values) {
      for (const value of values) {
        const url = webUrl(value);
        if (url && isEmbedStartUrl(url)) return withChatBridgeParam(url);
      }
      return "";
    }

    function openLinkFrom(params, data) {
      const meta = toolResultMeta(params);
      const openLink = meta["agent-native/openLink"];
      const metaUrl = openLinkWebUrlFrom(openLink);
      const record = data && typeof data === "object" ? data : {};
      const structuredOpenLinkUrl = openLinkWebUrlFrom(record.openLink);
      return firstNonEmbedStartUrl([
        metaUrl,
        record.embedTargetPath,
        record.deepLinkUrl,
        record.deepLink,
        structuredOpenLinkUrl,
        record.openUrl,
        record.url
      ]);
    }

    function embedStartUrlFrom(params, data) {
      const meta = toolResultMeta(params);
      const embedStart = meta["agent-native/embedStart"];
      const embedStartRecord =
        embedStart && typeof embedStart === "object" && !Array.isArray(embedStart)
          ? embedStart
          : {};
      const openLink = meta["agent-native/openLink"];
      const metaUrl = openLinkWebUrlFrom(openLink);
      const record = data && typeof data === "object" ? data : {};
      return firstEmbedStartUrl([
        embedStartRecord.startUrl,
        record.embedStartUrl,
        record.startUrl,
        record.url,
        openLinkWebUrlFrom(record.openLink),
        metaUrl
      ]);
    }

    function hostState() {
      if (openAiBridge) {
        return {
          context: {
            displayMode: openAiBridge.displayMode,
            availableDisplayModes: typeof openAiBridge.requestDisplayMode === "function"
              ? ["inline", "fullscreen", "pip"]
              : [],
            maxHeight: openAiBridge.maxHeight,
            locale: openAiBridge.locale,
            theme: openAiBridge.theme,
            view: openAiBridge.view
          },
          capabilities: { openai: true },
          version: openAiBridge.userAgent
        };
      }
      return {
        context: app && app.getHostContext ? app.getHostContext() : undefined,
        capabilities: app && app.getHostCapabilities ? app.getHostCapabilities() : undefined,
        version: app && app.getHostVersion ? app.getHostVersion() : undefined
      };
    }
${inAppView(`
    function appFrameTargetOrigin() {
      if (body.dataset.catalogMode !== "directory") return "*";
      const candidates = [openStartUrl, openUrl];
      for (const candidate of candidates) {
        if (!candidate) continue;
        try {
          const origin = new URL(candidate, window.location.href).origin;
          if (origin && origin !== "null") return origin;
        // coercion-ok: skip a malformed optional URL so the next host URL can be tried.
        } catch {}
      }
      return "";
    }

    function isTrustedAppFrameOrigin(origin) {
      return (
        body.dataset.catalogMode !== "directory" ||
        origin === "null" ||
        (!!origin && origin === appFrameTargetOrigin())
      );
    }
`)}
    function sendToAppFrame(message) {
      if (!appFrame || !appFrame.contentWindow) return;
      // ChatGPT sandboxes nested app frames to opaque origins. Only non-secret bridge data is sent here.
      try { appFrame.contentWindow.postMessage(message, "*"); } catch {}
    }

    function notifyOuterMcpAppReady() {
      try {
        window.parent.postMessage({ type: "agentNative.embeddedAppReady" }, "*");
      } catch {}
    }
${inAppView(`
    function nextWrapperRequestId() {
      wrapperRequestId += 1;
      return "mcp-wrapper-" + Date.now() + "-" + wrapperRequestId;
    }

    function respondToWrapperRequest(requestId, result) {
      if (!requestId) return;
      sendToAppFrame({
        type: "agentNative.mcpHost.response",
        data: {
          requestId,
          ok: !!(result && result.ok),
          result: result || {}
        }
      });
    }

    function wrapperRpcRequest(method, params, timeoutMs) {
      return new Promise((resolve) => {
        const id = nextWrapperRequestId();
        const timer = window.setTimeout(() => {
          wrapperRequests.delete(id);
          resolve({ ok: false, error: "MCP host bridge request timed out." });
        }, timeoutMs || wrapperRequestTimeoutMs);
        wrapperRequests.set(id, { resolve, timer });
        try {
          window.parent.postMessage(
            { jsonrpc: "2.0", id, method, params: params || {} },
            "*"
          );
        } catch (err) {
          wrapperRequests.delete(id);
          clearTimeout(timer);
          resolve({ ok: false, error: err && err.message ? err.message : String(err) });
        }
      });
    }

    function settleWrapperRpcResponse(message) {
      const id = typeof (message && message.id) === "string" ? message.id : "";
      if (!id) return false;
      const pending = wrapperRequests.get(id);
      if (!pending) return false;
      wrapperRequests.delete(id);
      clearTimeout(pending.timer);
      if (message.error) {
        pending.resolve({
          ok: false,
          error: message.error,
          code: message.error.code
        });
      } else {
        pending.resolve(message.result);
      }
      return true;
    }
`)}
    function sendHostContext() {
      sendToAppFrame({ type: "agentNative.mcpHostContext", data: hostStateForApp() });
    }

    function sendFrameReadyMessages(frame) {
      const originPayload = { type: "agentNative.frameOrigin", origin: window.location.origin };
      frameReadyMessageDelays.forEach((delay) => {
        setTimeout(() => {
          if (frame.contentWindow) frame.contentWindow.postMessage(originPayload, "*");
          sendHostContext();
        }, delay);
      });
    }

    function withChatBridgeParam(value) {
      if (typeof value !== "string" || !value) return value;
      try {
        const base = "http://agent-native.invalid";
        const url = value.startsWith("/") ? new URL(value, base) : new URL(value);
        url.searchParams.set(chatBridgeParam, "1");
        return value.startsWith("/")
          ? url.pathname + url.search + url.hash
          : url.toString();
      } catch {
        return value;
      }
    }
${inAppView(`
    function embedTicketFromStartUrl(value) {
      if (typeof value !== "string" || !value) return null;
      const url = new URL(value, window.location.href);
      return url.pathname.endsWith("/_agent-native/embed/start")
        ? url.searchParams.get("ticket") || null
        : null;
    }

    function rememberActiveEmbedSessionTicket(value) {
      const ticket = embedTicketFromStartUrl(value);
      if (ticket) activeEmbedSessionTicket = ticket;
    }

    function embedSessionArgsFor(
      value,
      renewInPlace = false,
      renewalSourceTicket = "",
    ) {
      if (
        body.dataset.catalogMode === "directory" ||
        typeof objectValue(toolResponseMetadata["agent-native/widgetSource"]).sourceTicket === "string"
      ) {
        const widgetSource = objectValue(
          toolResponseMetadata["agent-native/widgetSource"],
        );
        const originalSourceTicket =
          typeof widgetSource.sourceTicket === "string" &&
          widgetSource.sourceTicket.trim()
            ? widgetSource.sourceTicket
            : embedTicketFromStartUrl(openStartUrl || value);
        const sourceTicket = renewInPlace
          ? typeof renewalSourceTicket === "string" &&
            renewalSourceTicket.trim()
            ? renewalSourceTicket
            : null
          : originalSourceTicket;
        if (typeof sourceTicket !== "string" || !sourceTicket.trim()) {
          throw new Error(
            renewInPlace
              ? "The active widget session ticket is unavailable."
              : "The original widget session ticket is unavailable.",
          );
        }
        return {
          sourceTicket,
          ...(renewInPlace ? { renewInPlace: true } : {}),
        };
      }
      const chrome = typeof toolInput.chrome === "string" ? toolInput.chrome : "full";
      return typeof value === "string" && value.startsWith("/")
        ? { path: value, chrome }
        : { url: value, chrome };
    }
`)}
    // The link's parsed spelling, or "" when it is not one a person may be sent to.
    function webUrl(value) {
      if (typeof value !== "string" || !value || value.length > 8192) return "";
      if (value.includes("\\\\")) return "";
      for (const char of value) if (char < " " || char === "\\u007f") return "";
      const base = "https://agent-native.invalid";
      if (!URL.canParse(value, base)) return "";
      const url = new URL(value, base);
      if (url.protocol !== "https:" && url.protocol !== "http:") return "";
      if (url.username || url.password) return "";
      if (url.origin !== base) return url.href;
      const path = url.pathname + url.search + url.hash;
      return path.startsWith("//") ? "" : path;
    }

    function isEmbedStartUrl(value) {
      if (typeof value !== "string" || !value) return false;
      try {
        const url = new URL(value, window.location.href);
        return url.pathname.endsWith("/_agent-native/embed/start");
      } catch {
        return false;
      }
    }

    function localPathFromUrl(url, includeToken) {
      const next = new URL(url.href);
      if (!includeToken) next.searchParams.delete("__an_embed_token");
      return next.pathname + next.search + next.hash;
    }

    function rewriteRootRelativeHtmlUrls(html, appOrigin) {
      return String(html).replace(
        /\\b(src|href|poster|action)\\s*=\\s*(["'])\\/(?!\\/)/gi,
        (_match, name, quote) => String(name) + "=" + quote + appOrigin + "/"
      );
    }

    function removeHtmlCspMeta(html) {
      return String(html).replace(
        /<meta\\s+[^>]*http-equiv\\s*=\\s*(["'])?content-security-policy\\1?[^>]*>/gi,
        ""
      );
    }

    function appOriginConfigForDocument(parsed) {
      const script = parsed.querySelector("script[data-agent-native-app-origin-config]");
      if (!script) return {};
      const source = script.textContent || "";
      const prefix = "window.__AGENT_NATIVE_CONFIG__=Object.assign({},window.__AGENT_NATIVE_CONFIG__,";
      const suffix = ");";
      if (!source.startsWith(prefix) || !source.endsWith(suffix)) {
        throw new Error("Embedded app origin config is malformed.");
      }
      let appConfig;
      try {
        appConfig = JSON.parse(source.slice(prefix.length, -suffix.length));
      } catch (_err) {
        throw new Error("Embedded app origin config is not valid JSON.");
      }
      if (!appConfig || typeof appConfig !== "object" || Array.isArray(appConfig)) {
        throw new Error("Embedded app origin config must be an object.");
      }
      return appConfig;
    }

    function embedConfigForAppUrl(appUrl, appConfig) {
      const sanitizedTarget = localPathFromUrl(appUrl, false);
      return {
        origin: appUrl.origin,
        href: appUrl.href,
        baseHref: appUrl.origin + appUrl.pathname,
        target: sanitizedTarget,
        token: appUrl.searchParams.get("__an_embed_token") || "",
        chatBridgeActive: appUrl.searchParams.get(chatBridgeParam) === "1",
        chatBridgeParam,
        embedTokenParam: "__an_embed_token",
        embedTargetHeader: "x-agent-native-embed-target",
        appConfig
      };
    }
${inAppView(`
    function externalOpenUrlForAppUrl(appUrl) {
      if (openUrl) return openUrl;
      try {
        const url = new URL(appUrl.href);
        url.searchParams.delete("embedded");
        url.searchParams.delete("__an_embed_token");
        url.searchParams.delete(chatBridgeParam);
        return url.toString();
      } catch (_err) {
        return "";
      }
    }

    function installExternalOpenControl(appUrl) {
      const href = externalOpenUrlForAppUrl(appUrl);
      if (!href || !document.body || document.getElementById("agent-native-external-open-control")) {
        return;
      }
      const host = document.createElement("div");
      host.id = "agent-native-external-open-control";
      host.style.position = "fixed";
      host.style.top = "10px";
      host.style.right = "10px";
      host.style.zIndex = "2147483647";
      host.style.pointerEvents = "auto";
      const root = host.attachShadow ? host.attachShadow({ mode: "open" }) : host;
      root.innerHTML =
        '<style>' +
          ':host{all:initial;}' +
          'button{box-sizing:border-box;min-height:30px;border:1px solid color-mix(in srgb, CanvasText 18%, Canvas);border-radius:7px;background:Canvas;color:CanvasText;box-shadow:0 6px 22px color-mix(in srgb, CanvasText 14%, transparent);cursor:pointer;font:700 12px ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;padding:0 10px;white-space:nowrap;}' +
          'button:hover{background:color-mix(in srgb, CanvasText 6%, Canvas);}' +
        '</style>' +
        '<button type="button">Open in new tab</button>';
      const button = root.querySelector("button");
      if (button) {
        button.addEventListener("click", (event) => {
          event.preventDefault();
          void openHostLink({ url: href });
        });
      }
      document.body.appendChild(host);
    }
`)}
    function installReactRefreshPreambleFallback() {
      window.__vite_plugin_react_preamble_installed__ = true;
      if (typeof window.$RefreshReg$ !== "function") {
        window.$RefreshReg$ = function() {};
      }
      if (typeof window.$RefreshSig$ !== "function") {
        window.$RefreshSig$ = function() {
          return function(type) {
            return type;
          };
        };
      }
    }

    function installExternalEmbedRuntime(config) {
      window[${JSON.stringify(EXTERNAL_EMBED_WINDOW_KEY)}] = config;
      installReactRefreshPreambleFallback();
      try {
        if (config.target) {
          window.history.replaceState(window.history.state, "", config.target);
        }
      } catch (_err) {}
      // Keep transplanted auth storage on the same mount resolver as its reader.
      var resolveMcpAppEmbedBasePath = ${MCP_APP_EMBED_BASE_PATH_RESOLVER_SOURCE};
      function activeConfig() {
        return window[${JSON.stringify(EXTERNAL_EMBED_WINDOW_KEY)}] || config;
      }
      function workspaceMountOptions(active) {
        var appConfig = active.appConfig || {};
        return {
          workspaceRuntime: true,
          routerBasePath: window.__reactRouterContext && window.__reactRouterContext.basename,
          workspaceAppPath: appConfig.workspaceAppPath,
          workspaceAppMountPaths: appConfig.workspaceAppMountPaths,
          explicitRootPath: appConfig.explicitRootPath === true,
          frameworkRoutePrefix: appConfig.frameworkRoutePrefix
        };
      }
      function embedStorageKey(key) {
        var active = activeConfig();
        var appConfig = active.appConfig || {};
        if (appConfig.workspaceRuntime !== true) return key;
        var basePath = resolveMcpAppEmbedBasePath(
          "external-target",
          active.target || location.pathname,
          workspaceMountOptions(active)
        );
        if (typeof basePath !== "string") return undefined;
        return key + ":" + (basePath || "/");
      }
      try {
        if (config.token) {
          var tokenStorageKey = embedStorageKey(${JSON.stringify(EMBED_TOKEN_STORAGE_KEY)});
          if (tokenStorageKey) sessionStorage.setItem(tokenStorageKey, config.token);
        }
        if (config.chatBridgeActive && config.token) {
          var bridgeStorageKey = embedStorageKey(${JSON.stringify(MCP_CHAT_BRIDGE_STORAGE_KEY)});
          if (bridgeStorageKey) sessionStorage.setItem(bridgeStorageKey, config.token);
        }
      } catch (_err) {}
      if (window.__agentNativeExternalEmbedRuntimeInstalled) return;
      window.__agentNativeExternalEmbedRuntimeInstalled = true;
      function appOrigin() {
        try {
          return new URL(activeConfig().origin).origin;
        } catch (_err) {
          return "";
        }
      }
      function targetPath() {
        var active = activeConfig();
        return active.target || location.pathname + location.search;
      }
      function authorizedTargetPath() {
        var active = activeConfig();
        var appConfig = active.appConfig || {};
        var target = targetPath();
        if (appConfig.workspaceRuntime !== true) return target;
        var options = workspaceMountOptions(active);
        var targetMount = resolveMcpAppEmbedBasePath(
          "external-target",
          active.target || location.pathname,
          options
        );
        var currentMount = resolveMcpAppEmbedBasePath(
          "workspace-path",
          location.pathname,
          Object.assign({}, options, { preferDeclaredMounts: true })
        );
        if (typeof targetMount !== "string" || targetMount !== currentMount) {
          return null;
        }
        return target;
      }
      function requestBelongsToTargetMount(value, target) {
        var active = activeConfig();
        var appConfig = active.appConfig || {};
        if (appConfig.workspaceRuntime !== true) return true;
        var options = workspaceMountOptions(active);
        var targetMount = resolveMcpAppEmbedBasePath(
          "external-target",
          target,
          options
        );
        if (typeof targetMount !== "string") return false;
        var parsedUrl;
        try {
          parsedUrl = { url: new URL(value, location.href) };
        } catch (error) {
          parsedUrl = { error: error };
        }
        if (!("url" in parsedUrl)) return false;
        var url = parsedUrl.url;
        const origin = appOrigin();
        if (url.origin !== location.origin && url.origin !== origin) return false;
        var requestMount = resolveMcpAppEmbedBasePath(
          "workspace-path",
          url.pathname,
          Object.assign({}, options, { preferDeclaredMounts: true })
        );
        return typeof requestMount === "string" && requestMount === targetMount;
      }
      function rewrittenUrl(value, appendToken) {
        var active = activeConfig();
        const origin = appOrigin();
        if (!origin) return null;
        let url;
        try {
          url = new URL(value, location.href);
        } catch (_err) {
          return null;
        }
        if (url.origin !== location.origin && url.origin !== origin) return null;
        if (url.origin !== origin) {
          const app = new URL(origin);
          url.protocol = app.protocol;
          url.host = app.host;
        }
        const appConfig = active.appConfig || {};
        var frameworkRoutePrefix = appConfig.frameworkRoutePrefix || "/_agent-native";
        if (frameworkRoutePrefix.endsWith("/")) {
          frameworkRoutePrefix = frameworkRoutePrefix.slice(0, -1);
        }
        const eventsPath = frameworkRoutePrefix + "/events";
        const authorizedTarget = authorizedTargetPath();
        if (
          appendToken &&
          authorizedTarget !== null &&
          requestBelongsToTargetMount(value, authorizedTarget) &&
          active.token &&
          url.pathname.endsWith(eventsPath)
        ) {
          url.searchParams.set(active.embedTokenParam, active.token);
        }
        return url.toString();
      }
      function isPublicStaticAssetRequest(value) {
        if (typeof value !== "string" || !URL.canParse(value, location.href)) {
          return false;
        }
        var pathname = new URL(value, location.href).pathname || "";
        if (/(?:^|\\/)(?:_agent-native|api)\\//i.test(pathname)) return false;
        return /(?:^|\\/)assets\\/[^/]+\\.(?:m?js|css|map|woff2?|ttf|otf|svg|png|jpe?g|gif|webp|avif|ico)$/i.test(
          pathname
        );
      }
      function authHeaders(input, init) {
        var active = activeConfig();
        var authorizedTarget = authorizedTargetPath();
        var requestUrl = input instanceof Request ? input.url : input;
        if (
          authorizedTarget !== null &&
          (isPublicStaticAssetRequest(requestUrl) ||
            !requestBelongsToTargetMount(requestUrl, authorizedTarget))
        ) {
          authorizedTarget = null;
        }
        const headers = new Headers(
          init && init.headers ? init.headers : input instanceof Request ? input.headers : undefined
        );
        if (
          authorizedTarget !== null &&
          active.token &&
          !headers.has("Authorization")
        ) {
          headers.set("Authorization", "Bearer " + active.token);
        }
        if (
          authorizedTarget !== null &&
          !headers.has(active.embedTargetHeader)
        ) {
          headers.set(active.embedTargetHeader, authorizedTarget);
        }
        return headers;
      }
      // The host shows no console for this document, so read_view reports
      // the app's failed requests and whether each carried the panel session.
      function observedRequest(promise, method, url, headers) {
        function note(detail) {
          var list = window[${JSON.stringify(EMBED_REQUEST_FAILURES_WINDOW_KEY)}] ||
            (window[${JSON.stringify(EMBED_REQUEST_FAILURES_WINDOW_KEY)}] = []);
          var path;
          var queryToken = null;
          try {
            var parsedUrl = new URL(url);
            path = parsedUrl.pathname;
            queryToken = parsedUrl.searchParams.get(activeConfig().embedTokenParam || "__an_embed_token");
          } catch (_err) {
            path = String(url);
          }
          var sent = headers.get("Authorization");
          var panelToken = activeConfig().token;
          var suffix = !sent
            ? " (sent without the panel session)"
            : panelToken && sent !== "Bearer " + panelToken
              ? " (sent with a session other than the panel's)"
              : queryToken && queryToken !== panelToken
                ? " (its URL carried a session other than the panel's)"
                : "";
          var text = String(method || "GET").toUpperCase() + " " + path + " " + detail;
          if (list.length >= 5 || list.indexOf(text + suffix) >= 0) return function() {};
          // The entry keeps its place in request order while its reason loads.
          var index = list.push(text + suffix) - 1;
          return function(reason) {
            if (list[index] === text + suffix) list[index] = text + " " + reason + suffix;
          };
        }
        return promise.then(function(response) {
          if (!response.ok) {
            var addReason = note("HTTP " + response.status);
            // The refusal's own words name the failing check; a status alone
            // cannot tell an approval gate from an expired session.
            response.clone().text().then(function(body) {
              var parsed;
              try {
                parsed = JSON.parse(body);
              } catch (_err) {
                // coercion-ok: a body that is not JSON names no reason; the status stays.
                return;
              }
              var reason = parsed && [parsed.errorCode, parsed.error || parsed.statusMessage || parsed.message]
                .filter(function(part) { return typeof part === "string" && part; })
                .join(": ");
              if (reason) addReason(reason.slice(0, 160));
            }, function() {});
          }
          return response;
        }, function(error) {
          if (!error || error.name !== "AbortError") {
            note("failed: " + String((error && error.message) || error).slice(0, 120));
          }
          throw error;
        });
      }
      // Vite's preload helper adds lazy-route stylesheets as empty-valued CORS-mode
      // links under the app's assets; only those are rewritten, never a stylesheet
      // that asks for a CORS mode or an integrity check itself.
      // The sandbox loads the document's own stylesheets without CORS, so load these
      // the same way instead of failing the route with "Unable to preload CSS".
      if (typeof document !== "undefined" && document.head) {
        const originalAppendChild = document.head.appendChild.bind(document.head);
        document.head.appendChild = function(node) {
          if (
            node &&
            node.nodeName === "LINK" &&
            String(node.rel).toLowerCase() === "stylesheet" &&
            node.getAttribute("crossorigin") === "" &&
            !node.hasAttribute("integrity") &&
            String(node.href).indexOf("/assets/") >= 0
          ) {
            node.removeAttribute("crossorigin");
          }
          return originalAppendChild(node);
        };
      }
      if (typeof fetch === "function") {
        const originalFetch = fetch.bind(window);
        var pageFetch = fetch;
        window.fetch = function(input, init) {
          const raw = input instanceof Request ? input.url : String(input);
          const url = rewrittenUrl(raw, false);
          if (!url) return originalFetch(input, init);
          const nextInit = Object.assign({}, init || {}, {
            headers: authHeaders(input, init),
            credentials: "omit"
          });
          const method = (init && init.method) || (input instanceof Request ? input.method : "GET");
          return observedRequest(sendRewritten(), method, url, nextInit.headers);
          function sendRewritten() {
            if (input instanceof Request) {
              const requestInit = {
                method: input.method,
                mode: input.mode,
                cache: input.cache,
                redirect: input.redirect,
                referrer: input.referrer,
                referrerPolicy: input.referrerPolicy,
                integrity: input.integrity,
                keepalive: input.keepalive,
                signal: input.signal
              };
              // A body in init replaces the Request's, which may already be spent.
              if (nextInit.body !== undefined) {
                return originalFetch(url, Object.assign(requestInit, nextInit));
              }
              // Read the body first: a Request used as init sends it as a stream,
              // which needs HTTP/2 and which not every browser can send.
              return input.arrayBuffer().then(function(body) {
                return originalFetch(
                  url,
                  Object.assign(
                    requestInit,
                    body.byteLength > 0 ? { body: body } : null,
                    nextInit
                  )
                );
              });
            }
            return originalFetch(url, nextInit);
          }
        };
        // The requests it signs go out on a transport of their own, one per
        // token. It signs only on the target's mount and with a token; its
        // other requests still omit cookies, so they go out on another
        // transport, never the signed one or the page's. Asked as each read
        // is keyed and sent, so it follows the page between mounts. With no
        // app origin, every request passes through unchanged.
        var signedTransport = null;
        var unsignedTransport = {};
        window.fetch[Symbol.for(${JSON.stringify(FETCH_TRANSPORT_SYMBOL_KEY)})] = function() {
          if (!appOrigin()) return pageFetch;
          var token = activeConfig().token;
          if (!token || authorizedTargetPath() === null) {
            return unsignedTransport;
          }
          if (!signedTransport || signedTransport.token !== token) {
            signedTransport = { token: token, transport: {} };
          }
          return signedTransport.transport;
        };
        // Requests now go out signed by this runtime: the app reads the
        // session again over it.
        if (typeof window.dispatchEvent === "function") {
          window.dispatchEvent(
            new Event(${JSON.stringify(FETCH_TRANSPORT_CHANGED_EVENT)})
          );
        }
      }
      if (typeof XMLHttpRequest !== "undefined") {
        const originalOpen = XMLHttpRequest.prototype.open;
        const originalSend = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.open = function(method, url) {
          const rewritten = rewrittenUrl(url, false);
          this.__agentNativeExternalEmbed = !!rewritten;
          this.__agentNativeExternalEmbedUrl = url;
          return originalOpen.call(
            this,
            method,
            rewritten || url,
            arguments.length > 2 ? arguments[2] : true,
            arguments[3],
            arguments[4]
          );
        };
        XMLHttpRequest.prototype.send = function(body) {
          if (this.__agentNativeExternalEmbed) {
            try {
              var active = activeConfig();
              var authorizedTarget = authorizedTargetPath();
              if (
                authorizedTarget !== null &&
                requestBelongsToTargetMount(
                  this.__agentNativeExternalEmbedUrl,
                  authorizedTarget
                )
              ) {
                if (active.token) {
                  this.setRequestHeader("Authorization", "Bearer " + active.token);
                }
                this.setRequestHeader(active.embedTargetHeader, authorizedTarget);
              }
            } catch (_err) {}
          }
          return originalSend.call(this, body);
        };
      }
      if (typeof EventSource !== "undefined") {
        const OriginalEventSource = EventSource;
        window.EventSource = function(url, options) {
          return new OriginalEventSource(rewrittenUrl(url, true) || url, options);
        };
        window.EventSource.prototype = OriginalEventSource.prototype;
      }
    }

    function copyDocumentElementAttributes(source) {
      const target = document.documentElement;
      for (const attr of Array.from(target.attributes)) {
        target.removeAttribute(attr.name);
      }
      for (const attr of Array.from(source.attributes)) {
        target.setAttribute(attr.name, attr.value);
      }
    }

    function importChildren(source, target) {
      target.replaceChildren(
        ...Array.from(source.childNodes).map((node) => document.importNode(node, true))
      );
    }

    function importHeadChildrenWithBase(source, baseHref) {
      const base = document.createElement("base");
      base.href = baseHref;
      const nodes = Array.from(source.childNodes).filter((node) => {
        return !(
          node.nodeType === 1 &&
          String(node.nodeName || "").toLowerCase() === "base"
        );
      });
      document.head.replaceChildren(
        base,
        ...nodes.map((node) => document.importNode(node, true))
      );
      installBaseUrlFallback(baseHref);
    }

    // Claude's sandbox CSP sets base-uri 'self', so the base element above is
    // ignored there and URLs React creates after hydration (modulepreload
    // links, route chunks) would resolve against the sandbox origin and 404.
    function installBaseUrlFallback(baseHref) {
      if (document.baseURI === baseHref) return;
      const absolute = (value) => {
        if (
          typeof value !== "string" ||
          !value ||
          /^(?:[a-z][a-z0-9+.-]*:|\\/\\/|#)/i.test(value)
        ) {
          return value;
        }
        try {
          return new URL(value, baseHref).href;
        } catch (_err) {
          return value;
        }
      };
      const nativeSetAttribute = Element.prototype.setAttribute;
      Element.prototype.setAttribute = function(name, value) {
        const key = String(name).toLowerCase();
        const resource =
          (key === "href" && (this instanceof HTMLLinkElement)) ||
          (key === "src" && (this instanceof HTMLScriptElement || this instanceof HTMLImageElement));
        return nativeSetAttribute.call(this, name, resource ? absolute(value) : value);
      };
      const targets = [
        [HTMLLinkElement, "href"],
        [HTMLScriptElement, "src"],
        [HTMLImageElement, "src"]
      ];
      for (const [ctor, prop] of targets) {
        const descriptor = Object.getOwnPropertyDescriptor(ctor.prototype, prop);
        if (!descriptor || !descriptor.set) continue;
        Object.defineProperty(ctor.prototype, prop, {
          ...descriptor,
          set(value) {
            descriptor.set.call(this, absolute(value));
          }
        });
      }
    }

    function isModuleScript(script) {
      return (script.getAttribute("type") || "").trim().toLowerCase() === "module";
    }

    function isRunnableClassicScript(script) {
      const type = (script.getAttribute("type") || "").trim().toLowerCase();
      return !type || type === "text/javascript" || type === "application/javascript";
    }

    function runClassicScript(script) {
      const next = document.createElement("script");
      for (const attr of Array.from(script.attributes)) {
        if (attr.name === "type") continue;
        next.setAttribute(attr.name, attr.value);
      }
      if (script.src) {
        next.src = script.src;
      } else {
        next.textContent = script.textContent || "";
      }
      document.body.appendChild(next);
      next.remove();
    }

    function isEmbedRuntimeModulePath(pathname) {
      if (typeof pathname !== "string" || !pathname) return false;
      return /(?:^|\\/)(?:@(?:id|vite|fs|react-refresh)|app|node_modules|packages|src)(?:\\/|$)/.test(pathname) ||
        /(?:^|\\/)__x00__virtual:/.test(pathname) ||
        pathname.includes("virtual:react-router");
    }

    function appendEmbedParamsToAppUrl(url, config) {
      if (isEmbedRuntimeModulePath(url.pathname)) return url;
      if (config.token) url.searchParams.set(config.embedTokenParam, config.token);
      if (config.chatBridgeActive) url.searchParams.set(config.chatBridgeParam, "1");
      return url;
    }

    function rootRelativeSpecifierToAppUrl(specifier, config) {
      if (typeof specifier !== "string" || !specifier.startsWith("/") || specifier.startsWith("//")) {
        return specifier;
      }
      try {
        const url = new URL(specifier, config.origin);
        return appendEmbedParamsToAppUrl(url, config).toString();
      } catch (_err) {
        return specifier;
      }
    }

    function rootRelativeSpecifiersToAbsolute(code, config) {
      return String(code).replace(/(["'])\\/(?!\\/)([^"']*)/g, (_match, quote, rest) => {
        return quote + rootRelativeSpecifierToAppUrl("/" + rest, config);
      });
    }

    function relativeSpecifierToAppUrl(specifier, config, baseUrl) {
      if (typeof specifier !== "string" || !/^\\.\\.?\\//.test(specifier)) {
        return specifier;
      }
      try {
        const url = new URL(specifier, baseUrl || config.baseHref);
        if (url.origin === config.origin) {
          appendEmbedParamsToAppUrl(url, config);
        }
        return url.toString();
      } catch (_err) {
        return specifier;
      }
    }

    function relativeModuleSpecifiersToAbsolute(code, config, baseUrl) {
      return String(code)
        .replace(/(\\bimport\\s+(?:[^"']+?\\s+from\\s+)?)(["'])(\\.\\.?\\/[^"']*)\\2/g, (_match, prefix, quote, specifier) => {
          return prefix + quote + relativeSpecifierToAppUrl(specifier, config, baseUrl) + quote;
        })
        .replace(/(\\bimport\\s*\\(\\s*)(["'])(\\.\\.?\\/[^"']*)\\2/g, (_match, prefix, quote, specifier) => {
          return prefix + quote + relativeSpecifierToAppUrl(specifier, config, baseUrl) + quote;
        })
        .replace(/(\\bexport\\s+[^"']*?\\s+from\\s+)(["'])(\\.\\.?\\/[^"']*)\\2/g, (_match, prefix, quote, specifier) => {
          return prefix + quote + relativeSpecifierToAppUrl(specifier, config, baseUrl) + quote;
        });
    }

    function stripDevOnlyModuleImports(code) {
      return String(code).replace(
        /\\bimport\\s+(?:[^"']+\\s+from\\s+)?["'][^"']*(?:virtual:react-router\\/(?:inject-)?hmr-runtime|__x00__virtual:react-router\\/(?:inject-)?hmr-runtime)[^"']*["']\\s*;?/g,
        ""
      );
    }

    function namedImportBindings(specifierList) {
      return String(specifierList)
        .split(",")
        .map((part) => {
          const trimmed = part.trim();
          if (!trimmed) return "";
          return trimmed.replace(
            /^([A-Za-z_$][\\w$]*)\\s+as\\s+([A-Za-z_$][\\w$]*)$/,
            "$1: $2"
          );
        })
        .filter(Boolean)
        .join(", ");
    }

    function moduleCodeToClassicAsync(code, config, baseUrl) {
      return relativeModuleSpecifiersToAbsolute(
        rootRelativeSpecifiersToAbsolute(stripDevOnlyModuleImports(code), config),
        config,
        baseUrl
      )
        .replace(
          /\\bimport\\s+([A-Za-z_$][\\w$]*)\\s*,\\s*\\*\\s+as\\s+([A-Za-z_$][\\w$]*)\\s+from\\s+(["'][^"']+["'])\\s*;?/g,
          "const $2 = await import($3); const $1 = $2.default;"
        )
        .replace(
          /\\bimport\\s+([A-Za-z_$][\\w$]*)\\s*,\\s*\\{([\\s\\S]*?)\\}\\s*from\\s+(["'][^"']+["'])\\s*;?/g,
          (_match, defaultName, specifiers, source) =>
            "const { default: " +
            defaultName +
            (namedImportBindings(specifiers) ? ", " + namedImportBindings(specifiers) : "") +
            " } = await import(" +
            source +
            ");"
        )
        .replace(
          /\\bimport\\s+\\{([\\s\\S]*?)\\}\\s*from\\s+(["'][^"']+["'])\\s*;?/g,
          (_match, specifiers, source) =>
            "const { " + namedImportBindings(specifiers) + " } = await import(" + source + ");"
        )
        .replace(
          /\\bimport\\s+\\*\\s+as\\s+([A-Za-z_$][\\w$]*)\\s+from\\s+(["'][^"']+["'])\\s*;?/g,
          "const $1 = await import($2);"
        )
        .replace(
          /\\bimport\\s+([A-Za-z_$][\\w$]*)\\s+from\\s+(["'][^"']+["'])\\s*;?/g,
          "const { default: $1 } = await import($2);"
        )
        .replace(/\\bimport\\s+(["'][^"']+["'])\\s*;?/g, "await import($1);")
        .replace(/\\bimport\\((["'][^"']+["'])\\)\\s*;?/g, "await import($1);");
    }

    function scriptSourceUrl(script, config) {
      const raw = script.getAttribute("src") || "";
      if (!raw) return "";
      try {
        const url = new URL(raw, config.baseHref);
        if (url.origin === config.origin) {
          appendEmbedParamsToAppUrl(url, config);
        }
        return url.toString();
      } catch (_err) {
        return raw;
      }
    }

    async function moduleScriptCode(script, config) {
      const src = scriptSourceUrl(script, config);
      if (!src) return script.textContent || "";
      const response = await fetch(src, {
        credentials: "omit",
        headers: { Accept: "text/javascript, application/javascript, */*" }
      });
      if (!response.ok) {
        throw new Error("Module script returned HTTP " + response.status + ".");
      }
      return await response.text();
    }

    async function runModuleScriptAsClassic(script, config) {
      const sourceUrl = scriptSourceUrl(script, config) || config.baseHref;
      const code = moduleCodeToClassicAsync(
        await moduleScriptCode(script, config),
        config,
        sourceUrl
      );
      const runner = document.createElement("script");
      runner.textContent =
        "(async()=>{" +
        code +
        "})().catch((err)=>{console.error('[agent-native] transplanted app module failed',err);document.body.setAttribute('data-agent-native-hydration-error',String(err&&err.message||err));});";
      document.body.appendChild(runner);
      runner.remove();
    }

    async function mountTransplantedHtml(html, appUrl) {
      const parsed = new DOMParser().parseFromString(
        rewriteRootRelativeHtmlUrls(removeHtmlCspMeta(html), appUrl.origin),
        "text/html"
      );
      const config = embedConfigForAppUrl(
        appUrl,
        appOriginConfigForDocument(parsed)
      );
      installExternalEmbedRuntime(config);
      const scripts = Array.from(parsed.querySelectorAll("script"));
      copyDocumentElementAttributes(parsed.documentElement);
      importHeadChildrenWithBase(parsed.head, config.baseHref);
      importChildren(parsed.body, document.body);${inAppView(`
      installExternalOpenControl(appUrl);`)}
      for (const script of scripts) {
        if (isRunnableClassicScript(script)) runClassicScript(script);
      }
      for (const script of scripts) {
        if (isModuleScript(script)) await runModuleScriptAsClassic(script, config);
      }
    }

    function absoluteUrl(value, base) {
      try {
        return new URL(value, base).toString();
      } catch {
        return "";
      }
    }

    async function resolveTransplantAppDocumentSource(src) {
      if (!isEmbedStartUrl(src)) {
        return { url: new URL(src), response: null };
      }
      // A fetch has no document context, so the start route answers with its
      // redirect, and the app serves that page only to a request for HTML.
      const response = await fetch(src, {
        credentials: "omit",
        redirect: "follow",
        headers: {
          Accept: "text/html",
          "X-Agent-Native-Embed-Transplant": "1"
        }
      });
      const contentType = response.headers.get("content-type") || "";
      if (response.ok && /\\bapplication\\/json\\b/i.test(contentType)) {
        const data = await response.json();
        const location = typeof data.location === "string" ? data.location : "";
        const url = absoluteUrl(location, src);
        if (url) return { url: new URL(withChatBridgeParam(url)), response: null };
        throw new Error("Embedded app did not return a launch URL.");
      }
      return {
        url: new URL(response.url || src),
        response
      };
    }

    async function transplantAppDocument(src) {${inAppView(`
      window[${JSON.stringify(EMBED_SESSION_RENEWAL_WINDOW_KEY)}] =
        renewTransplantedEmbedSession;
      rememberActiveEmbedSessionTicket(src);`)}
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      appFrame = null;
      lastFrameSrc = src;
      setMessage("Loading app");
      const source = await resolveTransplantAppDocumentSource(src);
      const response = source.response || await fetch(source.url.href, {
        credentials: "omit",
        redirect: "follow",
        headers: { Accept: "text/html" }
      });
      if (!response.ok) {${inAppView(`
        if (response.status === 401 && isEmbedStartUrl(src)) {
          reportEmbedError(
            "transplant-auth",
            "Embedded app session expired (HTTP 401).",
            "Opaque-origin sandbox could not authenticate the embed.",
            401
          );
          refreshExpiredEmbedSession();
          return;
        }`)}
        reportEmbedError(
          "transplant-http",
          "Embedded app returned HTTP " + response.status + ".",
          undefined,
          response.status
        );
        throw new Error("Embedded app returned HTTP " + response.status + ".");
      }
      const html = await response.text();
      // Use the FINAL URL the fetch landed on after following redirects, NOT
      // the pre-redirect embed-start location. The embed ticket's targetPath is
      // /_agent-native/open?...&to=/plans/<id>, which 302-redirects to the real
      // app route; we render that route's HTML. If we replaceState to the
      // pre-redirect /_agent-native/open (a server-only framework route), the
      // hydrated React Router has no matching client route and throws a 404
      // ("No route matches URL /_agent-native/open"). response.url is the
      // resolved app route (/plans/<id>) the router can actually match.
      const appUrl = new URL(
        response.url || (source.url ? source.url.href : src),
      );${inResultView(`
      admitTransplantedResultView(response);`)}
      try {
        window.history.replaceState(window.history.state, "", localPathFromUrl(appUrl, false));
      } catch {}
      await mountTransplantedHtml(html, appUrl);${inAppView(`
      watchPageTools();`)}
      embedSessionRefreshAttempts = 0;
      notifyHostHeightRepeatedly();
    }
${inAppView(`
    function wantsEmbed() {
      if (toolInput.embed === false || toolInput.embed === "false") return false;
      if (embedByDefault) return true;
      return toolInput.embed === true || toolInput.embed === "true";
    }
`)}
    function renderModeSource() {
      const input = objectValue(toolInput);
      const result = objectValue(toolResultData);
      return {
        mode: typeof input.embedMode === "string"
          ? input.embedMode
          : typeof input.renderMode === "string"
            ? input.renderMode
            : typeof result.embedMode === "string"
              ? result.embedMode
              : typeof result.renderMode === "string"
                ? result.renderMode
                : "",
        frame: typeof input.frame === "string"
          ? input.frame
          : typeof result.frame === "string"
            ? result.frame
            : "",
        nested: input.nested === true || result.nested === true
      };
    }

    function supportedDisplayMode(mode) {
      if (openAiBridge && typeof openAiBridge.requestDisplayMode === "function") {
        return mode === "inline" || mode === "fullscreen" || mode === "pip";
      }
      const modes = hostState().context && hostState().context.availableDisplayModes;
      return Array.isArray(modes) && modes.includes(mode);
    }

    async function requestHostDisplayMode(mode) {
      let result;
      if (openAiBridge && typeof openAiBridge.requestDisplayMode === "function") {
        result = await openAiBridge.requestDisplayMode({ mode });
      } else {
        if (!app || typeof app.requestDisplayMode !== "function") {
          throw new Error("Display mode changes are not available in this host.");
        }
        result = await app.requestDisplayMode({ mode });
      }
      updateDisplayButton();
      sendHostContext();
      return result;
    }

    function updateDisplayButton() {
      const context = hostState().context || {};
      const nextMode = context.displayMode === "fullscreen" ? "inline" : "fullscreen";
      const supported = supportedDisplayMode(nextMode);
      displayButton.hidden = !supported || (fillsPane && nextMode === "fullscreen");
      displayButton.disabled = !supported;
      displayButton.textContent = nextMode === "fullscreen" ? "Fullscreen" : "Inline";
      displayButton.onclick = () => {
        if (!supportedDisplayMode(nextMode)) return;
        if (fillsPane && nextMode === "inline") {
          directoryWidgetOpenRequested = false;
          updateDirectoryWidgetLayout();
          notifyHostHeight();
        }
        void requestHostDisplayMode(nextMode).catch((err) => {
          console.warn("[agent-native] MCP host rejected display mode request", err);
        });
      };
    }

    // A directory widget on a host that offers fullscreen asks for it once, on
    // the first click into the app: never on load, which would take over the
    // chat before the user touched the widget. The flag is not reset, so a host
    // that refuses is not asked again.
    let fullscreenRequested = false;
    function requestFullscreenOnFirstInteraction() {
      if (!fillsPane || fullscreenRequested) return;
      const context = hostState().context || {};
      if ((context.displayMode || "inline") !== "inline") return;
      if (!supportedDisplayMode("fullscreen")) return;
      fullscreenRequested = true;
      void requestHostDisplayMode("fullscreen").catch((err) => {
        console.warn("[agent-native] MCP host rejected display mode request", err);
      });
    }

    // Focus moving into the cross-origin app frame is the only signal the
    // shell gets that the user clicked in it.
    window.addEventListener("blur", () => {
      if (appFrame && document.activeElement === appFrame) {
        requestFullscreenOnFirstInteraction();
      }
    });

    function setMessage(message) {
      stage.innerHTML = '<div class="message">' + esc(message) + '</div>';
    }

    function clearFrameReadyTimer() {
      if (!appFrameReadyTimer) return;
      clearTimeout(appFrameReadyTimer);
      appFrameReadyTimer = null;
    }

    function clearFrameLoadTimer() {
      if (!appFrameLoadTimer) return;
      clearTimeout(appFrameLoadTimer);
      appFrameLoadTimer = null;
    }
${inAppView(`
    function startFrameReadyTimer(frame) {
      clearFrameReadyTimer();
      appFrameReadyTimer = setTimeout(() => {
        if (!appFrameReady && appFrame === frame) renderFrameFallback();
      }, frameReadyTimeoutMs);
    }
`)}
    // Best-effort telemetry sink so inline-embed failures are visible in
    // Sentry (handshake timeout, transplant fetch status/CORS, auth, CSP).
    // The shell is a sandboxed opaque-origin iframe, so it POSTs to the app's
    // CORS-open /_agent-native/mcp/embed-error route. Deduped per stage+message
    // so a retry loop can't spam.
    const reportedEmbedErrorKeys = new Set();
    let embedErrorReportCount = 0;
    function embedReportUrls() {
      const embedStartPath = "/_agent-native/embed/start";
      const reportPath = "/_agent-native/mcp/embed-error";
      const values = [openStartUrl, openUrl, lastFrameSrc];
      for (const value of values) {
        if (typeof value === "string" && value) {
          if (!URL.canParse(value, window.location.href)) continue;
          const url = new URL(value, window.location.href);
          url.username = "";
          url.password = "";
          if (!url.pathname.endsWith(embedStartPath)) continue;
          const appBasePath = url.pathname.slice(0, -embedStartPath.length);
          url.pathname = appBasePath + "/_agent-native/mcp/embed-error";
          url.search = "";
          url.hash = "";
          return [url.href];
        }
      }

      const value = [openUrl, lastFrameSrc, openStartUrl].find(
        (candidate) =>
          typeof candidate === "string" &&
          candidate &&
          URL.canParse(candidate, window.location.href),
      );
      if (!value) return [];

      const url = new URL(value, window.location.href);
      url.username = "";
      url.password = "";
      const routeMarker = url.pathname.indexOf("/_agent-native/");
      if (routeMarker >= 0) {
        url.pathname = url.pathname.slice(0, routeMarker) + reportPath;
        url.search = "";
        url.hash = "";
        return [url.href];
      }

      url.pathname = reportPath;
      url.search = "";
      url.hash = "";
      return [url.href];
    }
    function reportEmbedError(stage, message, detail, status) {
      try {
        const key = String(stage) + "|" + String(message || "");
        if (reportedEmbedErrorKeys.has(key) || embedErrorReportCount >= 8) return;
        reportedEmbedErrorKeys.add(key);
        embedErrorReportCount += 1;
        const reportUrls = embedReportUrls();
        if (!reportUrls.length) return;
        const contextUrl = [openStartUrl, openUrl, lastFrameSrc].find(
          (value) =>
            typeof value === "string" &&
            value &&
            URL.canParse(value, window.location.href),
        );
        let embedUrl = "";
        if (contextUrl) {
          const url = new URL(contextUrl, window.location.href);
          // Embed paths can contain private resource identifiers.
          if (url.protocol === "http:" || url.protocol === "https:") {
            embedUrl = url.origin;
          }
        }
        let renderMode = "";
        try { renderMode = renderModeSource().mode || ""; } catch {}
        const body = JSON.stringify({
          stage: String(stage || ""),
          message: String(message || "").slice(0, 500),
          detail: detail ? String(detail).slice(0, 1200) : undefined,
          url: embedUrl,
          status: typeof status === "number" ? status : undefined,
          host: window.location.hostname || "",
          renderMode: renderMode,
          bridge: openAiBridge ? "openai" : app ? "native" : "none",
          userAgent: navigator.userAgent || ""
        });
        void (async () => {
          let lastFetchError;
          let lastResponseStatus;
          for (const reportUrl of reportUrls) {
            try {
              const response = await fetch(reportUrl, {
                method: "POST",
                credentials: "omit",
                keepalive: true,
                headers: { "Content-Type": "application/json" },
                body: body
              });
              if (response.status === 204) return;
              lastResponseStatus = response.status;
            } catch (error) {
              lastFetchError = error;
            }
          }
          if (lastFetchError || lastResponseStatus !== undefined) {
            console.warn("[agent-native] MCP embed error report was not accepted", {
              status: lastResponseStatus,
              error: lastFetchError
            });
          }
        })();
      } catch {}
    }
${inAppView(`
    function clearFallbackOverlay() {
      stage.querySelector("[data-fallback-overlay]")?.remove();
    }

    function renderFallbackOverlay({ title, copyHtml, retryLabel, onRetry }) {
      if (!appFrame || appFrame.parentElement !== stage) return false;
      clearFallbackOverlay();
      const overlay = document.createElement("div");
      overlay.className = "fallback-overlay";
      overlay.dataset.fallbackOverlay = "1";
      overlay.innerHTML =
        '<div class="fallback">' +
          '<div class="fallback-title">' + esc(title) + '</div>' +
          '<div class="fallback-copy">' + copyHtml + '</div>' +
          '<div class="fallback-actions">' +
            '<button type="button" class="primary" data-fallback-open>Open in new tab</button>' +
            '<button type="button" data-fallback-retry>' + esc(retryLabel) + '</button>' +
          '</div>' +
          (openUrl ? '<a class="fallback-url" href="' + esc(openUrl) + '" target="_blank" rel="noreferrer">' + esc(openUrl) + '</a>' : '') +
        '</div>';
      stage.appendChild(overlay);

      const fallbackOpen = overlay.querySelector("[data-fallback-open]");
      const fallbackRetry = overlay.querySelector("[data-fallback-retry]");
      if (fallbackOpen) {
        fallbackOpen.disabled = !openUrl;
        fallbackOpen.onclick = () => {
          if (openUrl) void openFallbackExternal();
        };
      }
      if (fallbackRetry) {
        fallbackRetry.disabled = typeof onRetry !== "function";
        fallbackRetry.onclick = () => {
          if (typeof onRetry === "function") void onRetry();
        };
      }
      return true;
    }

    function renderFrameFallback() {
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      appFrameReady = false;
      const fallbackCopy = openUrl
        ? "This chat host did not allow the embedded app frame to load inline. You can still open the same app route through the host or use the URL below."
        : "This chat host did not allow the embedded app frame to load inline.";
      reportEmbedError("frame-fallback", fallbackCopy);
      if (renderFallbackOverlay({
        title: "Open this app in its own tab",
        copyHtml: esc(fallbackCopy),
        retryLabel: "Try inline again",
        onRetry: lastFrameSrc
          ? () => renderFrame(lastFrameSrc)
          : undefined
      })) {
        return;
      }
      appFrame = null;
      stage.innerHTML =
        '<div class="fallback">' +
          '<div class="fallback-title">Open this app in its own tab</div>' +
          '<div class="fallback-copy">' + esc(fallbackCopy) + '</div>' +
          '<div class="fallback-actions">' +
            '<button type="button" class="primary" data-fallback-open>Open in new tab</button>' +
            '<button type="button" data-fallback-retry>Try inline again</button>' +
          '</div>' +
          (openUrl ? '<a class="fallback-url" href="' + esc(openUrl) + '" target="_blank" rel="noreferrer">' + esc(openUrl) + '</a>' : '') +
        '</div>';
      const fallbackOpen = stage.querySelector("[data-fallback-open]");
      const fallbackRetry = stage.querySelector("[data-fallback-retry]");
      if (fallbackOpen) {
        fallbackOpen.disabled = !openUrl;
        fallbackOpen.onclick = () => {
          if (openUrl) void openFallbackExternal();
        };
      }
      if (fallbackRetry) {
        fallbackRetry.disabled = !lastFrameSrc;
        fallbackRetry.onclick = () => {
          if (lastFrameSrc) renderFrame(lastFrameSrc);
        };
      }
    }

    function renderAppLaunchError(message) {
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      appFrameReady = false;
      const fallbackCopy = openUrl
        ? "The inline MCP app could not load in this chat host. You can open the same app route in a new tab or retry the inline load."
        : "The inline MCP app could not load in this chat host.";
      reportEmbedError("app-launch-error", message || fallbackCopy, message);
      const copyHtml = message
        ? '<div>' + esc(message) + '</div><div>' + esc(fallbackCopy) + '</div>'
        : esc(fallbackCopy);
      if (renderFallbackOverlay({
        title: "App did not load",
        copyHtml,
        retryLabel: "Retry",
        onRetry: () => {
          startedFor = "";
          void launchEmbed();
        }
      })) {
        return;
      }
      appFrame = null;
      stage.innerHTML =
        '<div class="fallback">' +
          '<div class="fallback-title">App did not load</div>' +
          '<div class="fallback-copy">' + copyHtml + '</div>' +
          '<div class="fallback-actions">' +
            '<button type="button" class="primary" data-fallback-open>Open in new tab</button>' +
            '<button type="button" data-fallback-retry>Retry</button>' +
          '</div>' +
          (openUrl ? '<a class="fallback-url" href="' + esc(openUrl) + '" target="_blank" rel="noreferrer">' + esc(openUrl) + '</a>' : '') +
        '</div>';
      const fallbackOpen = stage.querySelector("[data-fallback-open]");
      const fallbackRetry = stage.querySelector("[data-fallback-retry]");
      if (fallbackOpen) {
        fallbackOpen.disabled = !openUrl;
        fallbackOpen.onclick = () => {
          if (openUrl) void openHostLink({ url: openUrl });
        };
      }
      if (fallbackRetry) {
        fallbackRetry.onclick = () => {
          startedFor = "";
          void launchEmbed();
        };
      }
    }

    async function openFallbackExternal() {
      if (!openUrl) return;
      let url = withChatBridgeParam(openUrl);
      try {
        if (url) {
          const result = await callEmbedSessionTool(embedSessionArgsFor(url));
          const startUrl = embedStartUrlFrom(result, parseToolResult(result));
          if (startUrl) url = startUrl;
        }
      } catch (err) {
        console.warn("[agent-native] MCP fallback could not mint a fresh app session", err);
      }
      await openHostLink({ url });
    }
`)}
    function renderFrame(src) {${inAppView(`
      rememberActiveEmbedSessionTicket(src);`)}
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      const frame = document.createElement("iframe");
      frame.title = body.dataset.iframeTitle || "Agent-Native app";
      frame.src = src;
      ${ctx.catalogMode === "directory" ? "" : 'frame.allow = "clipboard-read; clipboard-write";'}
      appFrame = frame;
      appFrameReady = false;${inAppView(`
      notifyViewToolsChanged();`)}
      lastFrameSrc = src;
      appFrameDocumentState.loadGeneration += 1;
      frame.addEventListener("load", () => {
        if (appFrame !== frame) return;
        appFrameDocumentState.loadGeneration += 1;
        clearFrameLoadTimer();
        notifyOuterMcpAppReady();
        sendFrameReadyMessages(frame);
        ${resultView ? "resultViewFrameLoaded" : "startFrameReadyTimer"}(frame);
      });
      frame.addEventListener("error", () => {
        if (appFrame !== frame) return;
        renderFrameFallback();
      });
      stage.replaceChildren(frame);
      notifyHostHeight();
      appFrameLoadTimer = setTimeout(() => {
        if (!appFrameReady && appFrame === frame) renderFrameFallback();
      }, frameLoadTimeoutMs);
    }
${inAppView(`
    function refreshExpiredEmbedSession() {
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      appFrameReady = false;
      if (!openUrl) {
        renderFrameFallback();
        return;
      }
      if (embedSessionRefreshAttempts >= maxEmbedSessionRefreshAttempts) {
        renderAppLaunchError(
          "Embedded app session expired. Reopen the app to mint a fresh session."
        );
        return;
      }
      embedSessionRefreshAttempts += 1;
      spentStartUrl = openStartUrl;
      startedFor = "";
      lastFrameSrc = "";
      setMessage("Refreshing app session");
      void launchEmbed();
    }

    async function renewExpiredEmbedSession(
      requestId,
      frame,
      frameLoadGeneration,
    ) {
      const scopedMode = body.dataset.catalogMode === "directory" ||
        typeof objectValue(toolResponseMetadata["agent-native/widgetSource"]).sourceTicket === "string";
      const canDeliverRenewal = () =>
        frame === appFrame &&
        (!scopedMode ||
          appFrameDocumentState.loadGeneration === frameLoadGeneration);
      const sendRenewalResult = (message) => {
        if (!canDeliverRenewal()) return;
        sendToAppFrame(message);
      };
      if (!requestId || !frame || !canDeliverRenewal()) return;
      if (!openUrl) {
        sendRenewalResult({
          type: "agentNative.embedSessionRenewed",
          data: { requestId, ok: false },
        });
        return;
      }
      if (embedSessionRefreshAttempts >= maxEmbedSessionRefreshAttempts) {
        sendRenewalResult({
          type: "agentNative.embedSessionRenewed",
          data: { requestId, ok: false },
        });
        return;
      }

      embedSessionRefreshAttempts += 1;
      try {
        const result = await callEmbedSessionTool(
          embedSessionArgsFor(
            scopedMode ? openStartUrl || openUrl : openUrl,
            scopedMode,
            activeEmbedSessionTicket,
          ),
        );
        const data = parseToolResult(result);
        if (scopedMode) {
          if (data.renewed !== true) {
            sendRenewalResult({
              type: "agentNative.embedSessionRenewed",
              data: { requestId, ok: false },
            });
            return;
          }
          sendRenewalResult({
            type: "agentNative.embedSessionRenewed",
            data: { requestId, ok: true },
          });
          return;
        }
        const startUrl = embedStartUrlFrom(result, data);
        if (!startUrl) {
          sendRenewalResult({
            type: "agentNative.embedSessionRenewed",
            data: { requestId, ok: false },
          });
          return;
        }
        sendRenewalResult({
          type: "agentNative.embedSessionRenewed",
          data: { requestId, ok: true, startUrl },
        });
      } catch {
        sendRenewalResult({
          type: "agentNative.embedSessionRenewed",
          data: { requestId, ok: false },
        });
      }
    }

    // An app running in this window has the chat as its parent, not this shell,
    // so it asks for a renewal by calling this rather than by posting a message.
    async function renewTransplantedEmbedSession() {
      if (embedSessionRefreshAttempts >= maxEmbedSessionRefreshAttempts) {
        return false;
      }
      embedSessionRefreshAttempts += 1;
      try {
        const args = embedSessionArgsFor(
          openStartUrl || openUrl,
          true,
          activeEmbedSessionTicket,
        );
        if (!args.sourceTicket) return false;
        const data = parseToolResult(await callEmbedSessionTool(args));
        if (data.renewed !== true) return false;
        embedSessionRefreshAttempts = 0;
        return true;
      } catch (err) {
        console.warn("[agent-native] embedded session renewal failed", err);
        return false;
      }
    }

    function shouldSelfNavigateToApp() {
      const render = renderModeSource();
      const mode = render.mode;
      if (isClaudeMcpContentHost()) return true;
      if (mode === "iframe" || mode === "nested") return false;
      if (render.nested || render.frame === "iframe") return false;
      return true;
    }
`)}
    function shouldTransplantAppDocument() {
      const render = renderModeSource();
      const mode = render.mode;
      if (mode === "iframe" || mode === "nested" || render.frame === "iframe" || render.nested) {
        return false;
      }
      // ChatGPT is excluded so it uses the controlled nested frame instead:
      // transplant would cross-origin import() app chunks in its opaque-origin
      // sandbox, which it blocks (blank embed). embedMode "transplant" still forces it.
      return (
        isClaudeMcpContentHost() ||
        mode === "transplant" ||
        render.frame === "transplant"
      );
    }

    function isClaudeMcpContentHost() {
      try {
        return /(^|\\.)claudemcpcontent\\.com$/i.test(window.location.hostname || "");
      } catch {
        return false;
      }
    }
${inAppView(`
    function isChatGptSandboxHost() {
      try {
        const host = window.location.hostname || "";
        const appParam = new URL(window.location.href).searchParams.get("app");
        return /^(?:[^.]+\\.)?web-sandbox\\.oaiusercontent\\.com$/i.test(host) || appParam === "chatgpt";
      } catch {
        return false;
      }
    }

    function shouldRenderControlledAppFrame() {
      return !!openAiBridge || !!app || isChatGptSandboxHost();
    }

    function shouldDirectRenderKnownAppRoute(src) {
      return !!app && !openAiBridge && !isEmbedStartUrl(src) && !shouldTransplantAppDocument();
    }

    function canUseCookies() {
      try {
        void document.cookie;
        return true;
      } catch {
        // coercion-ok: the throw is the answer; a sandboxed frame cannot use cookies
        return false;
      }
    }

    function liveEmbedStartUrl() {
      if (!openStartUrl || openStartUrl === spentStartUrl) return "";
      const expiresAt = finiteNumber(
        objectValue(toolResponseMetadata["agent-native/embedStart"]).expiresAt,
      );
      return expiresAt && Date.now() >= expiresAt ? "" : openStartUrl;
    }

    function isCurrentFrameUrl(src) {
      try {
        return new URL(src, window.location.href).href === window.location.href;
      } catch {
        return false;
      }
    }

    function navigateToAppFrame(src) {
      rememberActiveEmbedSessionTicket(src);
      if (isCurrentFrameUrl(src)) {
        clearFrameReadyTimer();
        clearFrameLoadTimer();
        setMessage("App opened");
        notifyHostHeightRepeatedly();
        return;
      }
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      appFrame = null;
      lastFrameSrc = src;
      setMessage("Opening app");
      try {
        window.location.replace(src);
      } catch (err) {
        console.warn("[agent-native] MCP app self-navigation failed", err);
        renderFrameFallback();
      }
    }

    function nativeAppUsable() {
      return !!app && !openAiBridge;
    }
`)}
    async function ensureHostAppConnected() {
      if (!app || typeof app.connect !== "function") return;
      if (!appConnectPromise) {
        appConnectPromise = Promise.resolve(app.connect())
          .then(async (value) => {
            // Let the host process ui/notifications/initialized before follow-up calls.
            await new Promise((resolve) => window.setTimeout(resolve, 0));
            await new Promise((resolve) => window.setTimeout(resolve, 0));
            return value;
          })
          .catch((err) => {
            appConnectPromise = null;
            throw err;
          });
      }
      await appConnectPromise;
    }
${inAppView(`
    async function updateHostModelContext(data) {
      const params = {};
      if (Array.isArray(data && data.content)) params.content = data.content;
      if (data && data.structuredContent && typeof data.structuredContent === "object") {
        params.structuredContent = data.structuredContent;
      }
      if (nativeAppUsable() && typeof app.updateModelContext === "function") {
        await ensureHostAppConnected();
        return await app.updateModelContext(params);
      }
      return await wrapperRpcRequest("ui/update-model-context", params);
    }

    function openAiFollowUpPrompt(chat) {
      const message = typeof chat.message === "string" ? chat.message.trim() : "";
      const context = typeof chat.context === "string" ? chat.context.trim() : "";
      if (context || chat.structuredContent !== undefined) return null;

      const content = Array.isArray(chat.content) ? chat.content : [];
      const extraText = [];
      for (const part of content) {
        if (!part || part.type !== "text" || typeof part.text !== "string") return null;
        const audience = objectValue(part.annotations).audience;
        if (
          Array.isArray(audience) &&
          (!audience.includes("assistant") || !audience.includes("user"))
        ) return null;
        const text = part.text.trim();
        if (text && text !== message && !extraText.includes(text)) extraText.push(text);
      }

      const sections = [message];
      if (extraText.length) sections.push("Additional text:\\n" + extraText.join("\\n\\n"));
      return sections.filter(Boolean).join("\\n\\n");
    }
`)}
    // "noopener" would hide whether the browser blocked the tab, so it's cleared
    // on the tab instead.
    function openBlankTab(url) {
      const tab = window.open(url, "_blank");
      if (tab) tab.opener = null;
      return Boolean(tab);
    }

    async function openHostLink(data) {
      const url = webUrl(data && data.url);
      if (!url) return { isError: true };
      if (openAiBridge && typeof openAiBridge.openExternal === "function") {
        return await openAiBridge.openExternal({ href: url, redirectUrl: false });
      }
      if (app && typeof app.openLink === "function") {
        return await app.openLink({ url });
      }
      return openBlankTab(url) ? { ok: true } : { isError: true };
    }

    function notifyHostHeight() {
      updateDirectoryWidgetLayout();
      const compactInline = isCompactDirectoryWidget();
      if (applyHostFillMode() && !compactInline) return;
      const height = compactInline
        ? ${MCP_APP_INLINE_LAUNCHER_HEIGHT}
        : fillsPane
        ? paneFillHeight(hostState().context || {})
        : applyIntrinsicHeight(visibleIntrinsicHeight());
      if (app && typeof app.sendSizeChanged === "function") {
        try {
          app.sendSizeChanged({ height });
        } catch (err) {
          console.warn("[agent-native] MCP host rejected size update", err);
        }
      }
      if (!openAiBridge || typeof openAiBridge.notifyIntrinsicHeight !== "function") return;
      try {
        openAiBridge.notifyIntrinsicHeight({ height });
      } catch (err) {
        console.warn("[agent-native] ChatGPT rejected intrinsic height update", err);
      }
    }
${inAppView(`
    function respondToAppFrame(requestId, work) {
      if (!requestId) return;
      Promise.resolve(work)
        .then((result) => {
          sendToAppFrame({
            type: "agentNative.mcpHost.response",
            data: { requestId, ok: !(result && (result.ok === false || result.isError === true)), result }
          });
        })
        .catch((err) => {
          sendToAppFrame({
            type: "agentNative.mcpHost.response",
            data: {
              requestId,
              ok: false,
              error: err && err.message ? err.message : String(err)
            }
          });
        });
    }

    function acknowledgeHostChatNotSubmitted(requestId, request) {
      if (!requestId || (request && request.acknowledgedNotSubmitted)) return;
      if (request) request.acknowledgedNotSubmitted = true;
      respondToWrapperRequest(requestId, { ok: false, notSubmitted: true });
    }

    function cancelHostChat(requestId) {
      if (typeof requestId !== "string" || !requestId) return;
      const request = hostChatRequests.get(requestId);
      if (!request) return;
      request.cancelled = true;
      if (request.state === "queued") {
        acknowledgeHostChatNotSubmitted(requestId, request);
      }
    }

    function sendHostChat(chat) {
      const requestId = typeof (chat && chat.requestId) === "string" ? chat.requestId : "";
      const request = { state: "queued", cancelled: false };
      if (requestId) hostChatRequests.set(requestId, request);
      const result = hostChatQueue.then(() => {
        if (request.cancelled) {
          acknowledgeHostChatNotSubmitted(requestId, request);
          return;
        }
        request.state = "context";
        return sendHostChatNow(chat, request);
      });
      hostChatQueue = result.then(() => undefined, () => undefined);
      const finish = () => {
        if (requestId && hostChatRequests.get(requestId) === request) {
          hostChatRequests.delete(requestId);
        }
      };
      void result.then(finish, finish);
      return result;
    }

    async function sendHostChatNow(chat, hostChatRequest) {
      const requestId = typeof (chat && chat.requestId) === "string" ? chat.requestId : "";
      if (!chat || chat.submit === false) return;
      const message = typeof chat.message === "string" ? chat.message : "";
      if (!message.trim()) return;
      const context = typeof chat.context === "string" ? chat.context.trim() : "";
      const content = Array.isArray(chat.content) && chat.content.length
        ? chat.content
        : [{ type: "text", text: message }];
      const requestMode = chat.requestMode === "act" || chat.requestMode === "plan"
        ? chat.requestMode
        : chat.mode === "act" || chat.mode === "plan"
          ? chat.mode
          : null;
      const requestModePayload =
        requestMode
          ? { mode: requestMode, requestMode }
          : {};
      const structuredContent =
        chat && chat.structuredContent !== undefined
          ? chat.structuredContent
          : undefined;
      let fallbackAttempted = false;
      try {
        const contextContent = context
          ? [{ type: "text", text: context, annotations: { audience: ["assistant"] } }, ...content.filter((part) => part && part.type !== "text")]
          : content.filter((part) => part && part.type !== "text");
        const modelContext = {
          content: contextContent.map((part) => ({
            ...part,
            annotations: { ...(objectValue(part.annotations)), audience: ["assistant"] }
          })),
          ...(structuredContent !== undefined ? { structuredContent } : {}),
          ...requestModePayload
        };
        const contextResult = await updateHostModelContext(modelContext);
        if (contextResult && (contextResult.isError === true || contextResult.ok === false)) {
          throw new Error("MCP host rejected model context update.");
        }
      } catch (err) {
        if (hostChatRequest && hostChatRequest.cancelled) {
          acknowledgeHostChatNotSubmitted(requestId, hostChatRequest);
          return;
        }
        console.warn("[agent-native] MCP host rejected model context update", err);
        respondToWrapperRequest(requestId, {
          ok: false,
          notSubmitted: true,
          error: err && err.message ? err.message : String(err)
        });
        return;
      }
      if (hostChatRequest && hostChatRequest.cancelled) {
        acknowledgeHostChatNotSubmitted(requestId, hostChatRequest);
        return;
      }
      try {
        let result = null;
        if (nativeAppUsable() && typeof app.sendMessage === "function") {
          await ensureHostAppConnected();
        }
        if (hostChatRequest && hostChatRequest.cancelled) {
          acknowledgeHostChatNotSubmitted(requestId, hostChatRequest);
          return;
        }
        if (hostChatRequest) hostChatRequest.state = "sending";
        if (nativeAppUsable() && typeof app.sendMessage === "function") {
          result = await app.sendMessage({
            role: "user",
            content,
            ...requestModePayload
          });
        } else {
          result = await wrapperRpcRequest("ui/message", {
            role: "user",
            content,
            ...requestModePayload
          });
        }
        if ((result && result.isError) || (result && result.ok === false)) {
          const error = new Error("MCP host rejected the chat message.");
          if (result.code !== undefined) error.code = result.code;
          throw error;
        }
        respondToWrapperRequest(requestId, { ok: true, result });
      } catch (err) {
        const methodNotFound = err && Number(err.code) === -32601;
        if (hostChatRequest && hostChatRequest.cancelled) {
          if (methodNotFound || hostChatRequest.state !== "sending") {
            acknowledgeHostChatNotSubmitted(requestId, hostChatRequest);
          }
          return;
        }
        if (methodNotFound) {
          const fallbackPrompt = openAiFollowUpPrompt(chat);
          if (
            openAiBridge &&
            typeof openAiBridge.sendFollowUpMessage === "function" &&
            fallbackPrompt
          ) {
            fallbackAttempted = true;
            try {
              await openAiBridge.sendFollowUpMessage({
                prompt: fallbackPrompt,
                scrollToBottom: true,
                ...requestModePayload
              });
              respondToWrapperRequest(requestId, { ok: true });
              return;
            } catch (fallbackError) {
              err = fallbackError;
            }
          } else {
            console.warn("[agent-native] MCP Apps host cannot relay chat", err);
            respondToWrapperRequest(requestId, {
              ok: false,
              notSubmitted: true,
              error: err && err.message ? err.message : String(err)
            });
            return;
          }
        }
        if (
          hostChatRequest &&
          hostChatRequest.state !== "sending" &&
          !fallbackAttempted
        ) {
          console.warn("[agent-native] MCP Apps host connection failed", err);
          respondToWrapperRequest(requestId, {
            ok: false,
            notSubmitted: true,
            error: err && err.message ? err.message : String(err)
          });
          return;
        }
        console.warn("[agent-native] MCP host chat bridge failed", err);
        respondToWrapperRequest(requestId, { ok: false, error: err && err.message ? err.message : String(err) });
      }
    }

    window.addEventListener("message", (event) => {
      if (event.source !== window.parent) return;
      const message = event.data;
      if (!message || message.jsonrpc !== "2.0") return;
      settleWrapperRpcResponse(message);
    });

    window.addEventListener("message", (event) => {
      const message = event.data;
      const expiredSessionMessage =
        message?.type === "agentNative.embedSessionExpired" &&
        typeof message.embedStartUrl === "string" &&
        event.source === null &&
        (message.embedStartUrl === appFrame?.src ||
          message.embedStartUrl === lastFrameSrc);
      if (!isTrustedAppFrameOrigin(event.origin)) return;
      if (
        !appFrame ||
        (!expiredSessionMessage && event.source !== appFrame.contentWindow)
      )
        return;
      if (!message) return;
      const data = event.data.data || {};
      if (message.type === "agentNative.embeddedAppReady") {
        appFrameReady = true;
        clearFallbackOverlay();
        embedSessionRefreshAttempts = 0;
        clearFrameLoadTimer();
        clearFrameReadyTimer();
        notifyOuterMcpAppReady();
        return;
      }
      if (message.type === "agentNative.contentHeight") {
        const next = finiteNumber(data && data.height);
        if (next && Math.abs(next - reportedContentHeight) >= 1) {
          reportedContentHeight = next;
          notifyHostHeightSoon();
        }
        return;
      }
      if (message.type === "agentNative.embedSessionExpired") {
        if (!expiredSessionMessage && typeof data.requestId === "string") {
          void renewExpiredEmbedSession(
            data.requestId,
            appFrame,
            appFrameDocumentState.loadGeneration,
          );
        } else {
          // The server's expiry page names no request: it answered in place of
          // the app, so there is no mounted session to renew in place.
          refreshExpiredEmbedSession();
        }
        return;
      }
      if (message.type === "agentNative.embedSessionRenewalApplied") {
        embedSessionRefreshAttempts = 0;
        return;
      }
      if (message.type === "agentNative.submitChat") {
        void sendHostChat(data);
        return;
      }
      if (message.type === "agentNative.cancelChat") {
        cancelHostChat(data.requestId);
        return;
      }
      if (message.type === "agentNative.mcpHost.updateModelContext") {
        respondToAppFrame(data.requestId, updateHostModelContext(data));
        return;
      }
      if (message.type === "agentNative.mcpHost.openLink") {
        respondToAppFrame(data.requestId, openHostLink(data));
        return;
      }
      if (message.type === "agentNative.mcpHost.requestDisplayMode") {
        respondToAppFrame(data.requestId, requestHostDisplayMode(data.mode));
      }
    });
`)}
    function notifyHostHeightSoon() {
      requestAnimationFrame(() => notifyHostHeight());
    }

    function notifyHostHeightRepeatedly() {
      notifyHostHeight();
      [0, 250, 1000, 2500].forEach((delay) => {
        setTimeout(() => notifyHostHeight(), delay);
      });
    }

    window.addEventListener("resize", notifyHostHeightSoon, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", notifyHostHeightSoon, { passive: true });
    }
${inAppView(`
    async function launchEmbed() {
      updateDirectoryWidgetLayout();
      if (isCompactDirectoryWidget()) {
        notifyHostHeight();
        return;
      }
      let launchUrl = liveEmbedStartUrl() || openUrl;
      if (!launchUrl) {
        renderAppLaunchError("Open link was not available.");
        return;
      }
      if (!wantsEmbed()) {
        setMessage("Ready to open.");
        return;
      }
      try {
        const selfNavigate = shouldSelfNavigateToApp();
        if (startedFor === launchUrl) return;
        startedFor = launchUrl;
        // Only show "Loading app" when no frame is mounted. set_globals
        // re-launches constantly, so calling it every time would wipe the
        // just-mounted iframe; renderFrame/transplant own the stage on (re)mount.
        if (!appFrame) {
          setMessage("Loading app");
        }
        const embedUrl = withChatBridgeParam(launchUrl);
        if (selfNavigate && isEmbedStartUrl(embedUrl)) {
          if (shouldTransplantAppDocument()) {
            await transplantAppDocument(embedUrl);
          } else if (shouldRenderControlledAppFrame()) {
            renderFrame(embedUrl);
          } else {
            navigateToAppFrame(embedUrl);
          }
          return;
        }
        if (!selfNavigate && isEmbedStartUrl(embedUrl)) {
          renderFrame(embedUrl);
          return;
        }
        if (shouldDirectRenderKnownAppRoute(embedUrl) && canUseCookies()) {
          renderFrame(embedUrl);
          return;
        }
        const result = await callEmbedSessionTool(embedSessionArgsFor(embedUrl));
        const data = parseToolResult(result);
        // Read _meta too: a host may show structured content to the model,
        // so the server sends the start URL there instead.
        const startUrl = embedStartUrlFrom(result, data);
        if (!startUrl) {
          startedFor = "";
          renderAppLaunchError(data.error || "This app can be opened, but not embedded from this MCP server.");
          return;
        }
        if (selfNavigate) {
          if (shouldTransplantAppDocument()) {
            await transplantAppDocument(startUrl);
          } else if (shouldRenderControlledAppFrame()) {
            renderFrame(startUrl);
          } else {
            navigateToAppFrame(startUrl);
          }
        } else {
          renderFrame(startUrl);
        }
      } catch (err) {
        startedFor = "";
        renderAppLaunchError(err && err.message ? err.message : "Could not launch embedded app.");
      }
    }

    async function callEmbedSessionTool(args) {
      if (openAiBridge && typeof openAiBridge.callTool === "function") {
        return await openAiBridge.callTool(startTool, args);
      }
      if (!app || typeof app.callServerTool !== "function") {
        throw new Error("Host tool calls are not available.");
      }
      return await app.callServerTool({ name: startTool, arguments: args });
    }
`)}
    function updateHostOpenInAppUrl() {
      if (!openAiBridge || !openUrl || typeof openAiBridge.setOpenInAppUrl !== "function") {
        return;
      }
      try {
        openAiBridge.setOpenInAppUrl({ href: openUrl });
      } catch (err) {
        console.warn("[agent-native] ChatGPT rejected open-in-app URL", err);
      }
    }

    function updateOpenButton() {
      const buttonUrl = openUrl;
      openButton.disabled = !buttonUrl;
      openButton.textContent = body.dataset.openLabel || "Open in app";${inAppView(`
      openButton.onclick = () => {
        if (!buttonUrl) return;
        if (fillsPane) {
          void openDirectoryWidget();
        } else {
          void openHostLink({ url: buttonUrl });
        }
      };`)}
      updateHostOpenInAppUrl();
    }

    async function openDirectoryWidget() {
      directoryWidgetOpenRequested = true;
      updateDirectoryWidgetLayout();
      const displayMode = hostState().context?.displayMode;
      if (displayMode !== "fullscreen") {
        if (!supportedDisplayMode("fullscreen")) {
          notifyHostHeight();
          await launchEmbed();
          return;
        }
        try {
          const granted = await requestHostDisplayMode("fullscreen");
          if (granted?.mode !== "fullscreen") {
            notifyHostHeight();
            await launchEmbed();
            return;
          }
        } catch (err) {
          console.warn("[agent-native] MCP host could not open the widget fullscreen", err);
          notifyHostHeight();
          await launchEmbed();
          return;
        }
      }
      updateDirectoryWidgetLayout();
      notifyHostHeight();
      await launchEmbed();
    }

    function updateTitle(data) {
      const record = objectValue(data);
      const openLink = objectValue(toolResponseMetadata["agent-native/openLink"]);
      const label = record.label || openLink.label || record.app || record.view || body.dataset.appTitle || "App";
      titleEl.textContent = String(label);
    }

    let openAiBridgeWindow = window;

    function readOpenAiBridge() {
      // ChatGPT can inject the bridge into a sandbox around the widget HTML.
      let frame = window;
      while (frame) {
        let bridge;
        try {
          bridge = frame === window ? window.openai : frame.openai;
        } catch (err) {
          if (!err || err.name !== "SecurityError") throw err;
          // The widget window keeps a fallback listener if this proxy navigated away.
          if (frame === openAiBridgeWindow) openAiBridgeWindow = window;
        }
        if (bridge && typeof bridge === "object") {
          if (frame !== openAiBridgeWindow) {
            const previous = openAiBridgeWindow;
            frame.addEventListener("openai:set_globals", onOpenAiGlobals, { passive: true });
            openAiBridgeWindow = frame;
            if (previous && previous !== window) {
              try {
                previous.removeEventListener("openai:set_globals", onOpenAiGlobals);
              } catch (err) {
                // The previous WindowProxy may have navigated cross-origin; its listener is gone with it.
                if (!err || err.name !== "SecurityError") throw err;
              }
            }
          }
          return bridge;
        }
        if (frame === frame.parent) break;
        frame = frame.parent;
      }
      return null;
    }

    function isChatGptHostHint() {
      try {
        if (new URLSearchParams(window.location.search).get("app") === "chatgpt") return true;
      } catch (_err) {}
      try {
        if (/^(?:[^.]+\\.)?web-sandbox\\.oaiusercontent\\.com$/i.test(window.location.hostname || "")) return true;
      } catch (_err) {}
      try {
        const origins = window.location.ancestorOrigins;
        for (let i = 0; origins && i < origins.length; i += 1) {
          if (/(?:^|[./])(?:chatgpt\\.com|oaiusercontent\\.com)$/i.test(String(origins[i]))) return true;
        }
      } catch (err) {
        console.warn("[agent-native] could not inspect ancestor origins for the ChatGPT bridge", err);
      }
      try {
        return /chatgpt/i.test(String(navigator.userAgent || ""));
      } catch (_err) {
        return false;
      }
    }

    function openAiToolResultParams(bridge) {
      const params = {};
      if (bridge && bridge.toolOutput !== undefined) {
        if (bridge.toolOutput && typeof bridge.toolOutput === "object") {
          params.structuredContent = bridge.toolOutput;
        } else {
          params.content = [{ type: "text", text: String(bridge.toolOutput) }];
        }
      }
      if (bridge && bridge.toolResponseMetadata && typeof bridge.toolResponseMetadata === "object") {
        params._meta = bridge.toolResponseMetadata;
      }
      return params;
    }

    function syncOpenAiBridge(bridge) {
      if (!bridge) return false;
      openAiBridge = bridge;
      toolInput = objectValue(bridge.toolInput);
      const params = openAiToolResultParams(bridge);${inResultView(`
      noteResultViewParams(params);`)}
      toolResponseMetadata = toolResultMeta(params);
      const data = parseToolResult(params);
      toolResultData = objectValue(data);
      openUrl = ${openUrlFromResult};
      openStartUrl = embedStartUrlFrom(params, data);
      const openLinkLabel = objectValue(
        toolResponseMetadata["agent-native/openLink"],
      ).label;
      // set_globals fires constantly, and this sync calls notifyHostHeight/
      // sendHostContext which the host echoes back as another set_globals — an
      // infinite storm. Only do the host round-trips + (re)launch when something
      // we care about changed. Exclude maxHeight: the host mutates it every
      // event, which would defeat the guard.
      let signature;
      try {
        signature = JSON.stringify([
          toolInput,
          toolResponseMetadata["agent-native/widgetSource"],
          openUrl,
          openStartUrl,
          openLinkLabel,
          bridge.displayMode,
          bridge.theme,
          bridge.locale${inResultView(`,
          ...resultViewSignature(bridge)`)}
        ]);
      } catch {
        signature = null;
      }
      if (signature !== null && signature === lastOpenAiSyncSignature) {
        return true;
      }
      lastOpenAiSyncSignature = signature;
      updateTitle(data);
      updateDirectoryWidgetLayout();
      updateOpenButton();
      updateDisplayButton();
      notifyHostHeight();
      sendHostContext();
      if (${resultView ? "resultViewArrived(bridge)" : "openUrl || openStartUrl"}) {
        void launchEmbed();
      } else if (!appFrame) {
        // No open URL yet — a content-less result no longer reaches the host as
        // a widget (build-server marks it isError), so this is the transient
        // "waiting for the embed to resolve" state, not an empty box.
        setMessage("Waiting for app result");
      }
      return true;
    }

    function waitForOpenAiBridge() {
      const existing = readOpenAiBridge();
      if (existing) return Promise.resolve(existing);
      return new Promise((resolve) => {
        let settled = false;
        let pollTimer = 0;
        const finish = (bridge) => {
          if (settled) return;
          settled = true;
          window.removeEventListener("openai:set_globals", onGlobals);
          clearTimeout(timer);
          clearTimeout(pollTimer);
          resolve(bridge || readOpenAiBridge());
        };
        const poll = () => {
          const bridge = readOpenAiBridge();
          if (bridge) {
            finish(bridge);
            return;
          }
          pollTimer = window.setTimeout(poll, openAiBridgePollMs);
        };
        const onGlobals = () => finish(readOpenAiBridge());
        const timer = window.setTimeout(
          () => finish(null),
          isChatGptHostHint() ? chatGptOpenAiBridgeWaitMs : defaultOpenAiBridgeWaitMs
        );
        window.addEventListener("openai:set_globals", onGlobals, { passive: true });
        pollTimer = window.setTimeout(poll, openAiBridgePollMs);
      });
    }

    function onOpenAiGlobals() {
      const bridge = readOpenAiBridge();
      if (bridge && (!appFrame || openAiBridge)) syncOpenAiBridge(bridge);
    }
    window.addEventListener("openai:set_globals", onOpenAiGlobals, { passive: true });
${inAppView(`
    // App tools: the host calls these on this open view, so a "filter it" or
    // "open that one" turn changes the panel in place instead of opening a new view.
    const readViewToolName = "read_view";
    const navigateViewToolName = "navigate_view";
    const maxViewTextChars = 6000;
    const maxPageTools = 60;
    const pageToolWaitMs = 40000;
    const pageToolOrigins = new Map();
    let pageToolWatchStarted = false;

    function appPageToolHelper() {
      if (appFrame) return null;
      const helper = window.__agentNativeWebMcp;
      return helper && typeof helper.tools === "function" && typeof helper.call === "function"
        ? helper
        : null;
    }

    function currentViewUrl() {
      if (appFrame) {
        try {
          return new URL(appFrame.src, window.location.href);
          // coercion-ok: null means "no readable view URL"; read_view and navigate_view report it as an error
        } catch {
          return null;
        }
      }
      return lastFrameSrc ? new URL(window.location.href) : null;
    }

    // The transplanted app runs in this document, where the host shows no
    // console; read_view is the only place its load failures surface.
    const viewErrors = [];
    function rememberViewError(value) {
      const text = String(
        (value && (value.message || (value.reason && value.reason.message) || value.reason)) || value || "",
      ).slice(0, 300);
      if (text && viewErrors.length < 5 && !viewErrors.includes(text)) viewErrors.push(text);
    }
    window.addEventListener("error", (event) => rememberViewError(event.error || event.message));
    window.addEventListener("unhandledrejection", (event) => rememberViewError(event.reason));

    function readViewState() {
      // A nested app frame is cross-origin and moves on its own, so its src is
      // only the launch URL; reporting it would describe the wrong page.
      if (appFrame) throw new Error("This host shows the app in a nested frame, so its current page can't be read.");
      const url = currentViewUrl();
      if (!url) throw new Error("No app page has loaded in this view yet.");
      const state = {
        path: localPathFromUrl(url, false),
        title: document.title
      };
      {
        const selection = typeof window.getSelection === "function"
          ? String(window.getSelection() || "").trim()
          : "";
        if (selection) state.selectedText = selection.slice(0, maxViewTextChars);
        const root = document.querySelector("main") || document.body;
        state.visibleText = root
          ? String(root.innerText || "").replace(/\\s+/g, " ").trim().slice(0, maxViewTextChars)
          : "";
      }
      const loadError = document.body
        ? document.body.getAttribute("data-agent-native-hydration-error")
        : null;
      if (loadError) rememberViewError(loadError);
      const requestFailures = window[${JSON.stringify(EMBED_REQUEST_FAILURES_WINDOW_KEY)}];
      if (Array.isArray(requestFailures)) requestFailures.forEach(rememberViewError);
      if (viewErrors.length) state.errors = viewErrors.slice();
      return state;
    }

    function navigateView(rawPath) {
      const path = typeof rawPath === "string" ? rawPath.trim() : "";
      if (!path.startsWith("/") || path.startsWith("//")) {
        throw new Error("path must start with / and stay inside the open app, e.g. the path read_view returns.");
      }
      // The nested frame was launched on a session scoped to its start URL;
      // pointing it at a bare app route would drop that session.
      if (appFrame) {
        throw new Error("This host shows the app in a nested frame, so it can't be moved from here.");
      }
      const base = currentViewUrl();
      if (!base) throw new Error("No app page has loaded in this view yet.");
      const target = new URL(path, base);
      if (target.origin !== base.origin) throw new Error("path must stay inside the open app.");
      const nextPath = localPathFromUrl(target, false);
      // React Router reads the location on popstate, so a pushed entry plus a
      // popstate event moves the transplanted app without reloading it.
      const current = window.history.state;
      const idx = current && typeof current.idx === "number" ? current.idx + 1 : 0;
      window.history.pushState(
        { usr: null, key: Math.random().toString(36).slice(2, 10), idx },
        "",
        nextPath
      );
      window.dispatchEvent(new PopStateEvent("popstate", { state: window.history.state }));
      return { path: nextPath };
    }

    async function listViewTools() {
      // A nested cross-origin frame can be neither read nor moved from here.
      if (appFrame) return [];
      const tools = [
        {
          name: readViewToolName,
          title: "Read open app view",
          description: "Read the app page open beside the chat: its path, title, selected text and visible text. Call it before acting on what the user is looking at.",
          inputSchema: { type: "object", properties: {} },
          annotations: { readOnlyHint: true }
        },
        {
          name: navigateViewToolName,
          title: "Navigate open app view",
          description: "Show another page of the open app in place, such as a filtered list or one record. Pass a path in the form read_view returns.",
          inputSchema: {
            type: "object",
            properties: {
              path: {
                type: "string",
                description: "App path starting with /, in the form read_view returns, e.g. a list with a search query."
              }
            },
            required: ["path"]
          }
        }
      ];
      const helper = appPageToolHelper();
      if (!helper) return tools;
      pageToolOrigins.clear();
      try {
        const summaries = await helper.tools();
        for (const summary of (Array.isArray(summaries) ? summaries : []).slice(0, maxPageTools)) {
          if (!summary || typeof summary.name !== "string") continue;
          if (tools.some((tool) => tool.name === summary.name)) continue;
          const full = typeof helper.describe === "function"
            ? await helper.describe(summary.name, summary.origin)
            : null;
          const schema = full && full.inputSchema && full.inputSchema.type === "object"
            ? full.inputSchema
            : { type: "object", properties: {} };
          tools.push({
            name: summary.name,
            ...(summary.title ? { title: summary.title } : {}),
            description: String((full && full.description) || summary.description || summary.name),
            inputSchema: schema,
            ...(summary.readOnly ? { annotations: { readOnlyHint: true } } : {})
          });
          pageToolOrigins.set(summary.name, summary.origin);
        }
      } catch (err) {
        console.warn("[agent-native] page tools unavailable to the MCP host", err);
      }
      return tools;
    }

    async function callViewTool(params) {
      const record = objectValue(params);
      const name = typeof record.name === "string" ? record.name : "";
      const args = objectValue(record.arguments);
      try {
        let result;
        if (name === readViewToolName) {
          result = readViewState();
        } else if (name === navigateViewToolName) {
          result = navigateView(args.path);
        } else {
          const helper = appPageToolHelper();
          if (!helper) throw new Error("Unknown view tool: " + name);
          const origin = pageToolOrigins.get(name);
          const outcome = await helper.call(name, args, {
            waitMs: pageToolWaitMs,
            ...(origin ? { origin } : {})
          });
          if (!outcome || outcome.state !== "done") {
            throw new Error("Page tool " + name + " did not finish.");
          }
          if (!outcome.ok) throw new Error(outcome.error || "Page tool " + name + " failed.");
          result = outcome.result;
        }
        const structured = result && typeof result === "object" && !Array.isArray(result)
          ? result
          : undefined;
        return {
          content: [{
            type: "text",
            text: typeof result === "string" ? result : JSON.stringify(result === undefined ? null : result)
          }],
          ...(structured ? { structuredContent: structured } : {})
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: "text", text: err && err.message ? err.message : String(err) }]
        };
      }
    }

    function notifyViewToolsChanged() {
      if (app && typeof app.sendToolListChanged === "function") {
        try {
          app.sendToolListChanged();
        } catch (error) {
          console.warn("[agent-native] tools/list_changed notification failed", error);
        }
      }
    }

    // The app registers its WebMCP tools from module scripts that keep running
    // after the transplant mounts, so the first list_changed can arrive before
    // they exist. Re-announce when the helper appears and on every toolchange.
    function watchPageTools() {
      notifyViewToolsChanged();
      if (pageToolWatchStarted) return;
      pageToolWatchStarted = true;
      let timer = null;
      const schedule = () => {
        clearTimeout(timer);
        timer = setTimeout(notifyViewToolsChanged, 250);
      };
      let watchedContext = null;
      let helperSeen = false;
      let ticks = 0;
      const check = () => {
        const context = document.modelContext;
        if (context && context !== watchedContext && typeof context.addEventListener === "function") {
          context.addEventListener("toolchange", schedule);
          watchedContext = context;
        }
        if (!helperSeen && appPageToolHelper()) {
          helperSeen = true;
          schedule();
        }
        if ((helperSeen && watchedContext) || ++ticks >= 20) clearInterval(poll);
      };
      const poll = setInterval(check, 500);
      check();
    }
`)}
    function createNativeMcpAppsBridge() {
      let rpcId = 0;
      let connectPromise = null;
      let initialized = false;${inAppView(`
      let toolListChangedPending = false;`)}
      let hostContext = {};
      let hostContextFields = {};
      const pendingRequests = new Map();

      // ui/initialize answers { hostContext }; host-context-changed carries a
      // partial context, so merge it instead of replacing what we know.
      function setHostContext(payload, replace) {
        const nextHostContext = objectValue(payload);
        if (replace) hostContext = nextHostContext;
        const fields = objectValue(nextHostContext.hostContext || nextHostContext.context || nextHostContext);
        if (replace) {
          hostContextFields = { ...fields };
        } else {
          const merged = { ...hostContextFields, ...fields };
          if (
            fields.containerDimensions &&
            typeof fields.containerDimensions === "object" &&
            !Array.isArray(fields.containerDimensions)
          ) {
            merged.containerDimensions = {
              ...objectValue(hostContextFields.containerDimensions),
              ...fields.containerDimensions,
            };
          }
          hostContextFields = merged;
        }
      }

      function rpcNotify(method, params) {
        window.parent.postMessage({ jsonrpc: "2.0", method, params: params || {} }, "*");
      }

      function rpcRequest(method, params, timeoutMs) {
        return new Promise((resolve, reject) => {
          const id = ++rpcId;
          const timer = window.setTimeout(() => {
            pendingRequests.delete(id);
            reject(new Error("MCP Apps bridge request timed out: " + method));
          }, timeoutMs || nativeBridgeRequestTimeoutMs);
          pendingRequests.set(id, { resolve, reject, timer });
          window.parent.postMessage(
            { jsonrpc: "2.0", id, method, params: params || {} },
            "*"
          );
        });
      }

      function settleRpcResponse(message) {
        const pending = pendingRequests.get(message.id);
        if (!pending) return true;
        pendingRequests.delete(message.id);
        clearTimeout(pending.timer);
        if (message.error) {
          const error = new Error(message.error.message || "MCP Apps bridge request failed.");
          error.data = message.error.data;
          error.code = message.error.code;
          pending.reject(error);
          return true;
        }
        pending.resolve(message.result);
        return true;
      }

      function notificationParams(message) {
        return message && typeof message.params === "object" && message.params
          ? message.params
          : {};
      }

      function toolInputNotificationParams(params) {
        if (params && typeof params.arguments === "object" && params.arguments) {
          return params;
        }
        if (params && typeof params.input === "object" && params.input) {
          return { arguments: params.input };
        }
        return { arguments: objectValue(params) };
      }

      const nativeApp = {
        ontoolinput: null,
        ontoolresult: null,
        onhostcontextchanged: null,
        getHostContext() {
          return hostContextFields;
        },
        getHostCapabilities() {
          return hostContext.capabilities || { tools: true, messaging: true };
        },
        getHostVersion() {
          return hostContext.protocolVersion || "mcp-apps-postmessage";
        },
        async connect() {
          if (connectPromise) return await connectPromise;
          connectPromise = (async () => {
            window.addEventListener("message", onMessage, { passive: true });
            const result = await rpcRequest(
              "ui/initialize",
              {
                appInfo: { name: "Agent-Native Embed", version: "1.0.0" },
                appCapabilities: {
                  availableDisplayModes: ["inline", "fullscreen"]${inAppView(`,
                  tools: { listChanged: true }`)}
                },
                protocolVersion: "2026-01-26"
              },
              nativeBridgeInitializeTimeoutMs
            );
            setHostContext(result, true);
            rpcNotify("ui/notifications/initialized", {});
            initialized = true;${inAppView(`
            if (toolListChangedPending) {
              toolListChangedPending = false;
              rpcNotify("notifications/tools/list_changed", {});
            }`)}
            if (typeof nativeApp.onhostcontextchanged === "function") {
              nativeApp.onhostcontextchanged(hostContextFields);
            }
            return hostContext;
          })().catch((err) => {
            connectPromise = null;
            window.removeEventListener("message", onMessage);
            throw err;
          });
          return await connectPromise;
        },
        async callServerTool(request) {
          await nativeApp.connect();
          const record = objectValue(request);
          return await rpcRequest("tools/call", {
            name: record.name,
            arguments: objectValue(record.arguments)
          });
        },${inAppView(`
        async updateModelContext(params) {
          await nativeApp.connect();
          return await rpcRequest("ui/update-model-context", objectValue(params));
        },`)}
        async openLink(params) {
          const url = typeof (params && params.url) === "string" ? params.url : "";
          if (!url) return { isError: true };
          try {
            return await rpcRequest("ui/open-link", { url }, wrapperRequestTimeoutMs);
          } catch (err) {
            console.warn("[agent-native] MCP host open-link request failed", err);
          }
          return openBlankTab(url) ? { ok: true } : { isError: true };
        },
        async requestDisplayMode(params) {
          await nativeApp.connect();
          return await rpcRequest("ui/request-display-mode", objectValue(params));
        },
        sendSizeChanged(params) {
          if (initialized) rpcNotify("ui/notifications/size-changed", objectValue(params));
        },${inAppView(`
        sendToolListChanged() {
          if (initialized) rpcNotify("notifications/tools/list_changed", {});
          else toolListChangedPending = true;
        },`)}${inAppView(`
        async sendMessage(params) {
          await nativeApp.connect();
          return await rpcRequest("ui/message", objectValue(params));
        }`)}
      };

      async function answerHostRequest(message) {
        let reply;
        try {${inResultView(`
          if (message.method === "ui/resource-teardown") closeResultView();
          `)}${inAppView(`
          if (message.method === "tools/list") {
            reply = { result: { tools: await listViewTools() } };
          } else if (message.method === "tools/call") {
            reply = { result: await callViewTool(message.params) };
          } else`)} if (message.method === "ping" || message.method === "ui/resource-teardown") {
            reply = { result: {} };
          } else {
            reply = { error: { code: -32601, message: "Method not found: " + message.method } };
          }
        } catch (err) {
          reply = { error: { code: -32603, message: err && err.message ? err.message : String(err) } };
        }
        window.parent.postMessage({ jsonrpc: "2.0", id: message.id, ...reply }, "*");
      }

      function onMessage(event) {
        if (event.source !== window.parent) return;
        const message = event.data;
        if (!message || message.jsonrpc !== "2.0") return;
        const hasId = typeof message.id === "number" || typeof message.id === "string";
        if (hasId && typeof message.method === "string") {
          void answerHostRequest(message);
          return;
        }
        if (hasId) {
          settleRpcResponse(message);
          return;
        }
        if (typeof message.method !== "string") return;
        const params = notificationParams(message);
        if (message.method === "ui/notifications/tool-input") {
          if (typeof nativeApp.ontoolinput === "function") {
            nativeApp.ontoolinput(toolInputNotificationParams(params));
          }
          return;
        }
        if (message.method === "ui/notifications/tool-result") {
          if (typeof nativeApp.ontoolresult === "function") {
            nativeApp.ontoolresult(params);
          }
          return;
        }
        if (
          message.method === "ui/notifications/host-context-changed" ||
          message.method === "ui/notifications/host-context" ||
          message.method === "ui/notifications/context"
        ) {
          setHostContext(params, false);
          if (typeof nativeApp.onhostcontextchanged === "function") {
            nativeApp.onhostcontextchanged(hostContextFields);
          }
        }
      }

      return nativeApp;
    }

    async function startNativeMcpAppsBridge() {
      app = createNativeMcpAppsBridge();
      appConnectPromise = null;
      app.ontoolinput = (params) => {
        toolInput = params.arguments || {};
      };
      app.ontoolresult = (params) => {${inResultView(`
        noteResultViewParams(params);`)}
        const data = parseToolResult(params);
        toolResponseMetadata = objectValue(metadataRecord(params));
        toolResultData = objectValue(data);
        openUrl = ${openUrlFromResult};
        openStartUrl = embedStartUrlFrom(params, data);
        updateTitle(data);
        updateDirectoryWidgetLayout();
        updateOpenButton();
        void launchEmbed();
      };
      app.onhostcontextchanged = () => {
        handleHostContextChanged();
      };
      await ensureHostAppConnected();
      notifyOuterMcpAppReady();
      updateDirectoryWidgetLayout();
      updateDisplayButton();
      notifyHostHeight();
      sendHostContext();
    }

    function handleHostContextChanged() {
      updateDirectoryWidgetLayout();
      updateDisplayButton();
      notifyHostHeight();
      sendHostContext();
      if (
        fillsPane &&
        !isCompactDirectoryWidget() &&
        (openStartUrl || openUrl)
      ) {
        void launchEmbed();
      }
    }

    ${
      remoteBridgeFallbackEnabled
        ? `async function startMcpAppsBridge() {
      const { App } = await import("${MCP_APP_IMPORT}");
      app = new App(
        { name: "Agent-Native Embed", version: "1.0.0" },
        { availableDisplayModes: ["inline", "fullscreen"]${inAppView(", tools: { listChanged: true }")} },
        { autoResize: false }
      );${inAppView(`
      app.onlisttools = async () => ({ tools: await listViewTools() });
      app.oncalltool = async (params) => await callViewTool(params);`)}${inResultView(`
      app.onteardown = async () => {
        closeResultView();
        return {};
      };`)}
      appConnectPromise = null;
      app.ontoolinput = (params) => {
        toolInput = params.arguments || {};
      };
      app.ontoolresult = (params) => {${inResultView(`
        noteResultViewParams(params);`)}
        const data = parseToolResult(params);
        toolResponseMetadata = objectValue(metadataRecord(params));
        toolResultData = objectValue(data);
        openUrl = ${openUrlFromResult};
        openStartUrl = embedStartUrlFrom(params, data);
        updateTitle(data);
        updateDirectoryWidgetLayout();
        updateOpenButton();
        void launchEmbed();
      };
      app.onhostcontextchanged = () => {
        handleHostContextChanged();
      };
      await ensureHostAppConnected();
      notifyOuterMcpAppReady();
      updateDirectoryWidgetLayout();
      updateDisplayButton();
      notifyHostHeight();
      sendHostContext();
    }`
        : ""
    }
${resultViewScript}
    try {
      const nativeStartup = startNativeMcpAppsBridge();
      // ChatGPT may leave ui/initialize unanswered; the pane must not wait out
      // that 5 s timeout before telling the host it is ready.
      const openAiStartup = waitForOpenAiBridge().then((bridge) => {
        const synced = syncOpenAiBridge(bridge);
        if (synced) notifyOuterMcpAppReady();
        return synced;
      });
      await Promise.all([
        openAiStartup,
        nativeStartup.catch(async (nativeErr) => {
          await openAiStartup;
          if (openAiBridge) {
            console.warn("[agent-native] native MCP Apps bridge failed; using the ChatGPT bridge", nativeErr);
            app = null;
            return;
          }
          console.warn("[agent-native] native MCP Apps bridge failed", nativeErr);
          ${remoteBridgeFallbackEnabled ? "await startMcpAppsBridge();" : "throw nativeErr;"}
        })
      ]);
    } catch (err) {
      console.error("[agent-native] MCP app shell failed", err);
      reportEmbedError(
        "bridge-init",
        err && err.message ? err.message : "Could not initialize app.",
        err && err.stack ? String(err.stack) : undefined
      );
      setMessage(err && err.message ? err.message : "Could not initialize app.");
    }

    window.addEventListener("error", (event) => {
      const err = event && event.error;
      reportEmbedError(
        "window-error",
        (err && err.message) || (event && event.message) || "Uncaught error in MCP app embed.",
        err && err.stack ? String(err.stack) : undefined
      );
    });
    window.addEventListener("unhandledrejection", (event) => {
      const reason = event && event.reason;
      reportEmbedError(
        "unhandled-rejection",
        (reason && reason.message) || String(reason || "Unhandled promise rejection in MCP app embed."),
        reason && reason.stack ? String(reason.stack) : undefined
      );
    });
    })();
  </script>
</body>
</html>`;
    },
    csp: (ctx) => {
      const bridgeFallbackDomains =
        ctx.catalogMode === "directory" ? [] : ["https://esm.sh"];
      return {
        connectDomains: [
          ...bridgeFallbackDomains,
          MCP_APP_REQUEST_ORIGIN_CSP_SOURCE,
          ...(options.connectDomains ?? []),
          ...(options.frameDomains ?? []),
        ],
        resourceDomains: [
          ...bridgeFallbackDomains,
          MCP_APP_REQUEST_ORIGIN_CSP_SOURCE,
          ...(options.resourceDomains ?? []),
          ...(options.frameDomains ?? []),
        ],
        baseUriDomains: [
          MCP_APP_REQUEST_ORIGIN_CSP_SOURCE,
          ...(options.baseUriDomains ?? []),
        ],
        frameDomains,
      };
    },
    prefersBorder: false,
  };
}
