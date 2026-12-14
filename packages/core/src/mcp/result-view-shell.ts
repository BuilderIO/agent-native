import type { ActionMcpAppResultViewRead } from "../action.js";
import {
  MCP_RESULT_VIEW_MESSAGE_TYPE,
  MCP_RESULT_VIEW_META_KEY,
  MCP_RESULT_VIEW_PAGE_MESSAGE_TYPE,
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
 * shell's host bridges and its two document loaders. It never asks for an
 * embed session: `callEmbedSessionTool` throws in this shell.
 */
export function resultViewShellScript(view: {
  src: string;
  read: ActionMcpAppResultViewRead | undefined;
}): string {
  return String.raw`
    const resultView = ${scriptJson(view)};
    const resultViewMetaKey = ${scriptJson(MCP_RESULT_VIEW_META_KEY)};
    let resultViewParams = {};
    let resultViewStatus = "loading";
    let resultViewAnswer = null;
    let resultViewOpenUrl = "";
    let resultViewReadStarted = false;
    let resultViewTarget = null;

    function noteResultViewParams(params) {
      const record = objectValue(params);
      const nested = record.result || record.toolResult;
      if (nested && typeof nested === "object") noteResultViewParams(nested);
      else resultViewParams = record;
    }

    function resultViewAnswerFrom(params) {
      const answer = toolResultMeta(params)[resultViewMetaKey];
      return answer && typeof answer === "object" && "data" in answer ? answer : null;
    }

    function resultViewArrived(bridge) {
      return (bridge.toolOutput ?? bridge.toolResponseMetadata ?? null) !== null;
    }

    // A host that keeps _meta from the view still passes the link the server
    // adds as the result's last text block: "[Open page →](https://...)".
    function openLinkFromText(params) {
      const content = Array.isArray(params.content) ? params.content : [];
      const last = content.length > 1 ? content[content.length - 1] : null;
      const text = last && last.type === "text" && typeof last.text === "string"
        ? last.text.trim()
        : "";
      const match = /^\[[^\n]*→\]\((https?:\/\/[^\s()]+)\)$/.exec(text);
      return match ? webUrl(match[1]) : "";
    }

    function resultViewReadArguments() {
      const link = resultViewOpenUrl
        ? new URL(resultViewOpenUrl, window.location.href).searchParams
        : new URLSearchParams();
      const args = {};
      for (const [name, sources] of Object.entries(resultView.read.args)) {
        const value = sources
          .map((source) => {
            const field = source.slice(source.indexOf(".") + 1);
            if (source.startsWith("link.")) return link.get(field);
            return objectValue(source.startsWith("input.") ? toolInput : toolResultData)[field];
          })
          .find((candidate) =>
            typeof candidate === "string"
              ? candidate !== ""
              : typeof candidate === "number" || typeof candidate === "boolean"
          );
        if (value === undefined) return null;
        args[name] = value;
      }
      return args;
    }

    async function readResultViewAnswer() {
      if (!resultView.read || resultViewParams.isError === true) return null;
      const args = resultViewReadArguments();
      if (!args) return null;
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
      if (resultViewReadStarted) return;
      resultViewReadStarted = true;
      let answer = null;
      try {
        answer = await readResultViewAnswer();
      } catch (err) {
        console.warn("[agent-native] the result view could not read its answer again", err);
      }
      if (resultViewStatus === "ready") return;
      resultViewAnswer = answer;
      resultViewStatus = answer ? "ready" : "empty";
      sendResultView();
    }

    function sendResultView() {
      if (!resultViewTarget) return;
      resultViewTarget.window.postMessage({
        type: ${scriptJson(MCP_RESULT_VIEW_MESSAGE_TYPE)},
        data: {
          status: resultViewStatus,
          ...(resultViewAnswer ? { data: resultViewAnswer.data } : {}),
          truncated: !!resultViewAnswer && resultViewAnswer.truncated === true,
          openUrl: resultViewOpenUrl,
          openLabel: body.dataset.openLabel
        }
      }, resultViewTarget.origin);
    }

    // The answer goes only to the app page this shell loaded. A sandboxed
    // frame's opaque origin cannot be named as a target.
    function answerResultView(event) {
      const opaque = event.source === window || event.origin === "null";
      if (!opaque && event.origin !== new URL(resultView.src).origin) {
        renderResultViewFallback("The result view loaded from another origin.");
        return;
      }
      resultViewTarget = { window: event.source, origin: opaque ? "*" : event.origin };
      sendResultView();
    }

    // The only messages this view takes from the app page. A transplanted page
    // shares this window, so it posts to itself.
    window.addEventListener("message", (event) => {
      if (event.source !== (appFrame ? appFrame.contentWindow : window)) return;
      const message = objectValue(event.data);
      if (message.type !== ${scriptJson(MCP_RESULT_VIEW_PAGE_MESSAGE_TYPE)}) return;
      const data = objectValue(message.data);
      if (data.kind === "ready") {
        appFrameReady = true;
        clearFrameLoadTimer();
        clearFrameReadyTimer();
        answerResultView(event);
      } else if (data.kind === "height") {
        reportedContentHeight = finiteNumber(data.height) || reportedContentHeight;
        notifyHostHeightSoon();
      } else if (data.kind === "open") {
        void openHostLink({ url: data.url });
      }
    });

    async function launchResultView() {
      resultViewOpenUrl = openUrl || openLinkFromText(resultViewParams) || resultViewOpenUrl;
      const answer = resultViewAnswerFrom(resultViewParams);
      if (answer) {
        resultViewAnswer = answer;
        resultViewStatus = "ready";
      } else if (resultViewStatus === "loading") {
        void readResultView();
      }
      sendResultView();
      if (startedFor) return;
      startedFor = resultView.src;
      if (!shouldTransplantAppDocument()) {
        renderFrame(resultView.src);
        return;
      }
      try {
        await transplantAppDocument(resultView.src);
      } catch (err) {
        renderResultViewFallback(err && err.message ? err.message : String(err));
      }
    }

    function renderResultViewFallback(message) {
      clearFrameReadyTimer();
      clearFrameLoadTimer();
      appFrame = null;
      appFrameReady = false;
      resultViewTarget = null;
      reportEmbedError("result-view", message || "The result view page did not load.");
      stage.innerHTML =
        '<div class="fallback">' +
          '<div class="fallback-copy">This preview could not load here.</div>' +
          (resultViewOpenUrl
            ? '<button type="button" class="primary" data-result-view-open>' + esc(body.dataset.openLabel) + '</button>'
            : '') +
        '</div>';
      if (!stage.isConnected) document.body.replaceChildren(stage);
      const open = stage.querySelector("[data-result-view-open]");
      if (open) open.onclick = () => void openHostLink({ url: resultViewOpenUrl });
      reportedContentHeight = ${RESULT_VIEW_INITIAL_HEIGHT};
      notifyHostHeightSoon();
    }
`;
}
