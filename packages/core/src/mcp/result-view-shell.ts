import type { ActionMcpAppResultViewRead } from "../action.js";
import {
  MCP_RESULT_VIEW_HELLO_TYPE,
  MCP_RESULT_VIEW_META_KEY,
  MCP_RESULT_VIEW_NONCE_PARAM,
  MCP_RESULT_VIEW_READY_TYPE,
} from "../shared/mcp-result-view.js";

/** Shown until the app page reports the height of what it drew. */
export const RESULT_VIEW_INITIAL_HEIGHT = 160;
export const RESULT_VIEW_MIN_HEIGHT = 56;

export const RESULT_VIEW_SHELL_STYLE = `    .shell { gap: 0; }
    .bar { display: none; }
    .message, .fallback { min-height: 0; }
`;

function scriptJson(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

/**
 * The part of the `embedApp()` shell that runs a result view. It shares the
 * shell's host bridges and its two document loaders, and brings its own
 * `launchEmbed` and fallbacks: the code that asks for an embed session is left
 * out of this shell.
 */
export function resultViewShellScript(view: {
  src: string;
  /** The app's open route, whose query a desktop link carries. */
  openUrl: string;
  /**
   * Held here because a page in this window can hydrate the whole document,
   * and React then strips the shell's attributes from it.
   */
  openLabel: string;
  read: ActionMcpAppResultViewRead | undefined;
}): string {
  return String.raw`
    const resultView = ${scriptJson(view)};
    const resultViewOrigin = new URL(resultView.src).origin;
    const resultViewMetaKey = ${scriptJson(MCP_RESULT_VIEW_META_KEY)};
    const resultViewNonce = Array.from(
      crypto.getRandomValues(new Uint8Array(16)),
      (byte) => byte.toString(16).padStart(2, "0")
    ).join("");
    const resultViewReconnectTimeoutMs = 10000;
    const resultViewMetadataWaitMs = 1000;
    const resultViewArgumentMaxChars = 2000;
    let resultViewParams = {};
    let resultViewResult = {};
    let resultViewStatus = "loading";
    let resultViewAnswer = null;
    let resultViewLink = "";
    let resultViewOpenUrl = "";
    let resultViewReadTimer = null;
    let resultViewReadStarted = false;
    let resultViewPort = null;
    let resultViewConnectedOnce = false;
    let resultViewTransplanted = false;

    function noteResultViewParams(params) {
      const record = objectValue(params);
      const nested = record.result || record.toolResult;
      if (nested && typeof nested === "object") {
        noteResultViewParams(nested);
        return;
      }
      // ChatGPT passes the whole tool result inside the view's metadata.
      const whole = objectValue(objectValue(record._meta).mcp_tool_result);
      resultViewParams = { ...record, ...whole };
    }

    function resultViewAnswerFrom(params) {
      const answer = toolResultMeta(params)[resultViewMetaKey];
      return answer && typeof answer === "object" && "data" in answer ? answer : null;
    }

    // ChatGPT can set {} before the real metadata.
    function hasResultViewMetadata(bridge) {
      return Object.keys(objectValue(bridge.toolResponseMetadata)).length > 0;
    }

    function resultViewArrived(bridge) {
      return (bridge.toolOutput ?? null) !== null || hasResultViewMetadata(bridge);
    }

    function resultViewSignature(bridge) {
      return [
        resultViewArrived(bridge),
        hasResultViewMetadata(bridge),
        !!resultViewAnswerFrom(resultViewParams),
        resultViewParams.isError === true,
        resultViewLinkFrom(resultViewParams)
      ];
    }

    // A host that keeps _meta from the view still passes the link the server
    // adds as the result's last text block: "[Open page →](https://...)". For
    // the desktop app that link is agentnative://open with the same query.
    function openLinkFromText(params) {
      const content = Array.isArray(params.content) ? params.content : [];
      const last = content.length > 1 ? content[content.length - 1] : null;
      const text = last && last.type === "text" && typeof last.text === "string"
        ? last.text.trim()
        : "";
      const link = /^\[[^\n]*→\]\(([a-z-]+:\/\/[^\s()]+)\)$/.exec(text);
      if (!link) return "";
      const desktop = /^agentnative(?:-nightly)?:\/\/open(\?.*)?$/.exec(link[1]);
      return webUrl(desktop ? resultView.openUrl + (desktop[1] || "") : link[1]);
    }

    // The link the server made from the action's own link.
    function resultViewLinkFrom(params) {
      const openLink = toolResultMeta(params)["agent-native/openLink"];
      return firstNonEmbedStartUrl([openLinkWebUrlFrom(openLink), openLinkFromText(params)]);
    }

    function resultViewOpenUrlFrom(data) {
      return resultViewLinkFrom(resultViewParams) ||
        resultViewLink ||
        openLinkFrom(resultViewParams, data);
    }

    function isResultViewArgument(value) {
      if (typeof value === "string") {
        return value !== "" && value.length <= resultViewArgumentMaxChars;
      }
      return typeof value === "boolean" || Number.isFinite(value);
    }

    function resultViewReadArguments() {
      if (!resultView.read || resultViewParams.isError === true) return null;
      const link = resultViewLink
        ? new URL(resultViewLink, window.location.href).searchParams
        : new URLSearchParams();
      const args = {};
      for (const [name, sources] of Object.entries(resultView.read.args)) {
        const value = sources
          .map((source) => {
            const field = source.slice(source.indexOf(".") + 1);
            if (source.startsWith("link.")) return link.get(field);
            return objectValue(source.startsWith("input.") ? toolInput : resultViewResult)[field];
          })
          .find(isResultViewArgument);
        if (value === undefined) return null;
        args[name] = value;
      }
      return args;
    }

    async function readResultViewAnswer(args) {
      const name = resultView.read.tool;
      const result = openAiBridge && typeof openAiBridge.callTool === "function"
        ? await openAiBridge.callTool(name, args)
        : await app.callServerTool({ name, arguments: args });
      const read = objectValue(parseToolResult(result));
      if (result && result.isError) throw new Error(read.error || name + " failed.");
      return resultViewAnswerFrom(result) ||
        (Object.keys(read).length > 0 ? { data: read } : null);
    }

    async function readResultView() {
      resultViewReadTimer = null;
      if (resultViewStatus === "ready" || resultViewReadStarted) return;
      let answer = null;
      const args = resultViewReadArguments();
      if (args) {
        resultViewReadStarted = true;
        try {
          answer = await readResultViewAnswer(args);
        } catch (err) {
          console.warn("[agent-native] the result view could not read its answer again", err);
        }
        if (resultViewStatus === "ready" || resultViewParams.isError === true) return;
      }
      resultViewAnswer = answer;
      resultViewStatus = answer ? "ready" : "empty";
      sendResultView();
    }

    // ChatGPT can set the tool's output a moment before the metadata that
    // holds the answer.
    function readResultViewSoon() {
      const metadataMayFollow = openAiBridge
        ? !hasResultViewMetadata(openAiBridge)
        : isChatGptHostHint();
      if (resultViewReadTimer !== null && metadataMayFollow) return;
      clearTimeout(resultViewReadTimer);
      resultViewReadTimer = setTimeout(
        () => void readResultView(),
        metadataMayFollow ? resultViewMetadataWaitMs : 0
      );
    }

    function sendResultView() {
      if (!resultViewPort) return;
      resultViewPort.postMessage({
        status: resultViewStatus,
        ...(resultViewAnswer ? { data: resultViewAnswer.data } : {}),
        truncated: !!resultViewAnswer && resultViewAnswer.truncated === true,
        openUrl: resultViewOpenUrl,
        openLabel: resultView.openLabel
      });
    }

    function disconnectResultViewPage() {
      if (resultViewPort) resultViewPort.close();
      resultViewPort = null;
      appFrameReady = false;
    }

    function closeResultView() {
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      clearTimeout(resultViewReadTimer);
      disconnectResultViewPage();
    }

    function waitForResultViewPage(timeoutMs) {
      clearFrameReadyTimer();
      appFrameReadyTimer = setTimeout(() => {
        if (!resultViewPort) renderFrameFallback();
      }, timeoutMs);
    }

    // A load means the frame may hold another document, so the page in it has
    // to connect again.
    function resultViewFrameLoaded(frame) {
      disconnectResultViewPage();
      frame.contentWindow.postMessage({ type: ${scriptJson(MCP_RESULT_VIEW_HELLO_TYPE)} }, "*");
      waitForResultViewPage(
        resultViewConnectedOnce ? resultViewReconnectTimeoutMs : frameReadyTimeoutMs
      );
    }

    // Runs before any script of a page that will share this window.
    function admitTransplantedResultView(response) {
      if (new URL(response.url).origin !== resultViewOrigin) {
        throw new Error("The result view's page loaded from another origin.");
      }
      resultViewTransplanted = true;
      waitForResultViewPage(frameReadyTimeoutMs);
    }

    // Lets this shell's frame load only the app's origin. Browsers check every
    // redirect against it, where the URL's nonce would follow to the new site.
    function pinResultViewFrame() {
      const policy = document.createElement("meta");
      policy.setAttribute("http-equiv", "Content-Security-Policy");
      policy.setAttribute("content", "frame-src " + resultViewOrigin);
      document.head.append(policy);
    }

    // The frame only looks empty when the browser stops it; this event says why.
    document.addEventListener("securitypolicyviolation", (event) => {
      if (!appFrame || event.disposition !== "enforce") return;
      if (event.effectiveDirective === "frame-src") renderFrameFallback();
    });

    // A host that sandboxes this shell leaves the frame no origin either, so
    // "null" means the app only there, and only because the frame is pinned.
    function isResultViewPage(event, nonce) {
      if (!appFrame) return resultViewTransplanted && event.source === window;
      if (event.source !== appFrame.contentWindow || nonce !== resultViewNonce) return false;
      if (event.origin === resultViewOrigin) return true;
      if (event.origin === "null" && window.origin === "null") return true;
      renderAppLaunchError("The result view's page loaded from another origin.");
      return false;
    }

    function openResultViewLink(url) {
      const activation = navigator.userActivation;
      if (activation && !activation.isActive) return;
      void openHostLink({ url });
    }

    function takeResultViewRequest(request) {
      if (request.kind === "height") {
        reportedContentHeight = finiteNumber(request.height) || reportedContentHeight;
        notifyHostHeightSoon();
      } else if (request.kind === "open") {
        openResultViewLink(request.url);
      }
    }

    // The page's one window message. The answer and every later request go over
    // the port it brings, which no other document can read or write.
    window.addEventListener("message", (event) => {
      const message = objectValue(event.data);
      const port = event.ports && event.ports[0];
      if (message.type !== ${scriptJson(MCP_RESULT_VIEW_READY_TYPE)} || !port) return;
      if (!isResultViewPage(event, message.nonce)) {
        port.close();
        return;
      }
      disconnectResultViewPage();
      resultViewPort = port;
      resultViewConnectedOnce = true;
      appFrameReady = true;
      clearFrameLoadTimer();
      clearFrameReadyTimer();
      port.onmessage = ({ data }) => {
        if (port === resultViewPort) takeResultViewRequest(objectValue(data));
      };
      sendResultView();
    });

    async function launchEmbed() {
      const data = parseToolResult(resultViewParams);
      resultViewResult = objectValue(data);
      resultViewLink = resultViewLinkFrom(resultViewParams) || resultViewLink;
      resultViewOpenUrl = openUrl || resultViewOpenUrl;
      const answer = resultViewAnswerFrom(resultViewParams);
      if (answer || resultViewParams.isError === true) {
        clearTimeout(resultViewReadTimer);
        resultViewReadTimer = null;
        resultViewAnswer = answer;
        resultViewStatus = answer ? "ready" : "empty";
      } else if (resultViewStatus !== "ready" && !resultViewReadStarted) {
        readResultViewSoon();
      }
      sendResultView();
      if (startedFor) return;
      startedFor = resultView.src;
      if (!shouldTransplantAppDocument()) {
        const src = new URL(resultView.src);
        src.hash = ${scriptJson(`${MCP_RESULT_VIEW_NONCE_PARAM}=`)} + resultViewNonce;
        pinResultViewFrame();
        renderFrame(src.href);
        return;
      }
      try {
        await transplantAppDocument(resultView.src);
      } catch (err) {
        renderAppLaunchError(err && err.message ? err.message : String(err));
      }
    }

    function renderFrameFallback() {
      renderAppLaunchError("The result view's page did not load.");
    }

    function renderAppLaunchError(message) {
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      disconnectResultViewPage();
      resultViewTransplanted = false;
      appFrame = null;
      reportEmbedError("result-view", message);
      stage.innerHTML =
        '<div class="fallback">' +
          '<div class="fallback-copy">This preview could not load here.</div>' +
          (resultViewOpenUrl
            ? '<button type="button" class="primary" data-result-view-open>' + esc(resultView.openLabel) + '</button>'
            : '') +
        '</div>';
      if (!stage.isConnected) document.body.replaceChildren(stage);
      const open = stage.querySelector("[data-result-view-open]");
      if (open) {
        open.onclick = (event) => {
          if (event.isTrusted) openResultViewLink(resultViewOpenUrl);
        };
      }
      reportedContentHeight = ${RESULT_VIEW_INITIAL_HEIGHT};
      notifyHostHeightSoon();
    }
`;
}
