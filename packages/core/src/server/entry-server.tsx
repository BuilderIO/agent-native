import type { ReactElement } from "react";
import ReactDOMServer from "react-dom/server.browser";
import type { EntryContext, RouterContextProvider } from "react-router";

const { renderToReadableStream } = ReactDOMServer;

import { isbot } from "isbot";

import {
  getSsrSessionBootstrapScriptTag,
  SsrSessionBootstrapContext,
} from "../shared/ssr-session-bootstrap-slot.js";
import { wrapWithAnalytics } from "./analytics.js";
import {
  documentBuildId,
  documentBuildIdMetaTag,
} from "./document-build-id.js";
import {
  CHUNK_RECOVERY_BOOTSTRAP_TAG,
  installEarlyHeadScripts,
} from "./early-head-scripts.js";

export const streamTimeout = 5_000;

/**
 * The document's build id, served as an inline script first in <head> so a client chunk —
 * which no longer bakes the commit — has the value before its first render and before any
 * action can compare it with the server's. Empty when the release id is unknown: an empty
 * stamp must never be written as the string "undefined".
 */
function buildIdStampScriptTag(): string {
  const value = documentBuildId();
  return value
    ? `<script data-agent-native-build-id>globalThis.__AGENT_NATIVE_BUILD_ID__=${JSON.stringify(value)};</script>`
    : "";
}

const HAS_OWN_BOOTSTRAP_TAG = `<script data-agent-native-has-own-bootstrap>if(typeof Object.hasOwn!=="function"){Object.defineProperty(Object,"hasOwn",{configurable:true,writable:true,value:{hasOwn(object,key){if(object==null)throw new TypeError("Cannot convert nullish value to object");return Object.prototype.hasOwnProperty.call(object,key)}}.hasOwn})}</script>`;

type ServerRouterComponent = (props: {
  context: EntryContext;
  url: string;
}) => ReactElement;

export type DocumentRequestHandler = (
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
) => Promise<Response>;

export function createDocumentRequestHandler(
  ServerRouter: ServerRouterComponent,
  options?: { includeAnalytics?: (pathname: string) => boolean },
): DocumentRequestHandler {
  return async function handleDocumentRequest(
    request: Request,
    responseStatusCode: number,
    responseHeaders: Headers,
    routerContext: EntryContext,
    _loadContext: RouterContextProvider,
  ): Promise<Response> {
    if (request.method.toUpperCase() === "HEAD") {
      return new Response(null, {
        status: responseStatusCode,
        headers: responseHeaders,
      });
    }

    const url = new URL(request.url);
    if (url.pathname.startsWith("/.well-known/")) {
      return new Response(null, { status: 404 });
    }

    const userAgent = request.headers.get("user-agent");
    const waitForAll =
      (userAgent && isbot(userAgent)) || routerContext.isSpaMode;

    const abortController = new AbortController();
    const timeoutId = setTimeout(() => abortController.abort(), streamTimeout);

    let sessionPath: string | null = null;
    const recordSessionBootstrap = (path: string) => {
      sessionPath = path;
    };

    try {
      // The shell, which renders the app's providers, is complete once this
      // resolves, so the session read it records is known before any byte of
      // <head> is sent.
      const body = await renderToReadableStream(
        <SsrSessionBootstrapContext.Provider value={recordSessionBootstrap}>
          <ServerRouter context={routerContext} url={request.url} />
        </SsrSessionBootstrapContext.Provider>,
        {
          signal: abortController.signal,
          onError(error: unknown) {
            if (!abortController.signal.aborted) {
              responseStatusCode = 500;
              console.error(error);
            }
          },
        },
      );

      if (waitForAll) {
        await body.allReady;
      }

      responseHeaders.set("Content-Type", "text/html; charset=utf-8");
      const headScripts =
        HAS_OWN_BOOTSTRAP_TAG +
        CHUNK_RECOVERY_BOOTSTRAP_TAG +
        buildIdStampScriptTag() +
        documentBuildIdMetaTag() +
        (sessionPath ? getSsrSessionBootstrapScriptTag(sessionPath) : "");
      const shell = installEarlyHeadScripts(body, headScripts);
      const includeAnalytics =
        options?.includeAnalytics?.(url.pathname) ?? true;
      return new Response(includeAnalytics ? wrapWithAnalytics(shell) : shell, {
        headers: responseHeaders,
        status: responseStatusCode,
      });
    } finally {
      clearTimeout(timeoutId);
    }
  };
}

let defaultDocumentRequestHandler: DocumentRequestHandler | null = null;

async function getDefaultDocumentRequestHandler(): Promise<DocumentRequestHandler> {
  if (!defaultDocumentRequestHandler) {
    const { ServerRouter } = await import("react-router");
    defaultDocumentRequestHandler = createDocumentRequestHandler(ServerRouter);
  }
  return defaultDocumentRequestHandler;
}

export async function handleDocumentRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
  loadContext: RouterContextProvider,
): Promise<Response> {
  const handler = await getDefaultDocumentRequestHandler();
  return handler(
    request,
    responseStatusCode,
    responseHeaders,
    routerContext,
    loadContext,
  );
}

export default handleDocumentRequest;
