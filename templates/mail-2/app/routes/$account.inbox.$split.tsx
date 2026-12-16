import {
  inboundWorkspaceLoaderResponse,
  readInboundAccountPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

// Supported account-prefixed split link: `/<email>/inbox/:split`. An
// unsupported split answers 404 rather than falling back to another account's
// default inbox.
function routeLoader({ request }: { request: Request }): Response {
  const url = new URL(request.url);
  const parsed = readInboundAccountPath(url.pathname);
  const rawSplitId = parsed?.segments[2];
  if (!parsed || parsed.segments.length !== 3 || parsed.segments[1] !== "inbox")
    throwInboundNotFound();
  return inboundWorkspaceLoaderResponse({
    search: url.search,
    accountEmail: parsed.accountEmail,
    rawSplitId,
    rawThreadId: url.searchParams.get("thread") ?? undefined,
  });
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function AccountInboxSplitRoute() {
  return null;
}
