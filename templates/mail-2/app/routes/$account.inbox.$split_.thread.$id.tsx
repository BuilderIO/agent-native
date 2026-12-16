import {
  inboundWorkspaceLoaderResponse,
  readInboundAccountPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

// Supported account-prefixed split+thread link:
// `/<email>/inbox/:split/thread/:id`. The trailing `_` on `$split_` keeps this
// a sibling of `$account.inbox.$split.tsx` instead of a child, so the split
// route's redirect cannot swallow the thread.
function routeLoader({ request }: { request: Request }): Response {
  const url = new URL(request.url);
  const parsed = readInboundAccountPath(url.pathname);
  const rawSplitId = parsed?.segments[2];
  const rawThreadId = parsed?.segments[4];
  if (
    !parsed ||
    parsed.segments.length !== 5 ||
    parsed.segments[1] !== "inbox" ||
    parsed.segments[3] !== "thread"
  )
    throwInboundNotFound();
  return inboundWorkspaceLoaderResponse({
    search: url.search,
    accountEmail: parsed.accountEmail,
    rawSplitId,
    rawThreadId,
  });
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function AccountInboxThreadRoute() {
  return null;
}
