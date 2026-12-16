import {
  inboundWorkspaceLoaderResponse,
  type InboundWorkspaceRouteArgs,
} from "../components/mail/mail-workspace-route";

// Supported inbound split link: `/inbox/important` and `/inbox/other`. Any
// other split answers 404 rather than silently showing the default inbox.
function routeLoader({ params, request }: InboundWorkspaceRouteArgs) {
  const url = new URL(request.url);
  return inboundWorkspaceLoaderResponse({
    search: url.search,
    rawSplitId: params.split,
    rawThreadId: url.searchParams.get("thread") ?? undefined,
  });
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function InboxSplitRoute() {
  return null;
}
