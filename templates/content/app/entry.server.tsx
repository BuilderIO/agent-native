import {
  createDocumentRequestHandler,
  streamTimeout,
} from "@agent-native/core/server/entry-server";
import { ServerRouter } from "react-router";

import { isPageViewPath } from "./lib/page-view-route";

const handleDocumentRequest = createDocumentRequestHandler(ServerRouter, {
  includeAnalytics: (pathname) => !isPageViewPath(pathname),
});

export { streamTimeout };
export default handleDocumentRequest;
