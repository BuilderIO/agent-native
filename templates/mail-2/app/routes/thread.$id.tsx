import { getSampleThread } from "../../server/lib/inbox-fixtures.js";
import {
  decodeInboundThreadId,
  inboundWorkspaceLoaderResponse,
  stripRouterDataSuffix,
  throwInboundNotFound,
  type InboundWorkspaceRouteArgs,
} from "../components/mail/mail-workspace-route";

// Supported inbound thread link: `/thread/:id`. The loader maps it onto the
// canonical `/home?thread=...` workspace query; the component never renders.
function routeLoader({ request }: InboundWorkspaceRouteArgs) {
  const url = new URL(request.url);
  const coldDocument = !url.pathname.endsWith(".data");
  const pathname = stripRouterDataSuffix(url.pathname);
  const trimmed =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  const rawThreadId = trimmed.split("/").at(-1);
  const threadId = decodeInboundThreadId(rawThreadId);
  if (
    coldDocument &&
    url.searchParams.get("sample") === "1" &&
    threadId &&
    !getSampleThread(threadId)
  ) {
    throwInboundNotFound();
  }
  return inboundWorkspaceLoaderResponse({
    search: url.search,
    rawThreadId,
  });
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function ThreadRoute() {
  return null;
}
