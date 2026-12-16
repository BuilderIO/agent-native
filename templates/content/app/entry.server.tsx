import {
  createDocumentRequestHandler,
  streamTimeout,
} from "@agent-native/core/server/entry-server";
import { ServerRouter } from "react-router";

const handleDocumentRequest = createDocumentRequestHandler(ServerRouter, {
  includeAnalytics: (pathname) => !/^\/view\/page\/*$/i.test(pathname),
});

export { streamTimeout };
export default handleDocumentRequest;
