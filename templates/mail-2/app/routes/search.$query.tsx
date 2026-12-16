import {
  readMailSearchPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

export { shouldRevalidateWorkspaceRoute as shouldRevalidate } from "../components/mail/mail-workspace-route";

// Canonical committed-search link: `/search/<percent-encoded query>`. The path
// renders the workspace directly rather than redirecting, so reload and
// back/forward restore the query from the URL. A malformed query segment
// answers 404 instead of falling back to the unfiltered inbox.
function routeLoader({
  request,
  url = new URL(request.url),
}: {
  request: Request;
  url?: URL;
}): null {
  const path = readMailSearchPath(url.pathname);
  if (path.kind !== "search") throwInboundNotFound();
  return null;
}

export function meta() {
  return [{ title: "Mail" }];
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function SearchRoute() {
  return null;
}
