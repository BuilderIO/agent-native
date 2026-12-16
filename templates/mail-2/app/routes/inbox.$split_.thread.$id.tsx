import {
  inboundWorkspaceLoaderResponse,
  stripRouterDataSuffix,
  type InboundWorkspaceRouteArgs,
} from "../components/mail/mail-workspace-route";

// Supported inbound split+thread link: `/inbox/:split/thread/:id`. The trailing
// `_` on `$split_` keeps this a sibling of `inbox.$split.tsx` instead of a
// child, so the split route's redirect cannot swallow the thread.
function routeLoader({ params, request }: InboundWorkspaceRouteArgs) {
  const url = new URL(request.url);
  const pathname = stripRouterDataSuffix(url.pathname);
  const trimmed =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname;
  return inboundWorkspaceLoaderResponse({
    search: url.search,
    rawSplitId: params.split,
    rawThreadId: trimmed.split("/").at(-1),
  });
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function InboxThreadRoute() {
  return null;
}
