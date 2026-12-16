import { getSampleThread } from "../../server/lib/inbox-fixtures.js";
import {
  decodeInboundThreadId,
  inboundWorkspaceLoaderResponse,
  readInboundAccountPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

// Supported account-prefixed thread link: `/<email>/thread/:id`. The account
// and thread segments are validated, then the route redirects to the canonical
// `/home?account=...&thread=...` workspace query.
function routeLoader({ request }: { request: Request }): Response {
  const url = new URL(request.url);
  const coldDocument = !url.pathname.endsWith(".data");
  const parsed = readInboundAccountPath(url.pathname);
  const rawThreadId = parsed?.segments[2];
  if (
    !parsed ||
    parsed.segments.length !== 3 ||
    parsed.segments[1] !== "thread"
  )
    throwInboundNotFound();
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
    accountEmail: parsed.accountEmail,
    rawThreadId,
  });
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function AccountThreadRoute() {
  return null;
}
