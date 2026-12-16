import {
  readMailSearchPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

export { shouldRevalidateWorkspaceRoute as shouldRevalidate } from "../components/mail/mail-workspace-route";

// Canonical committed-search link with the open thread in the tail:
// `/search/<percent-encoded query>/thread/<id>`. The tail is the same workspace
// state a `thread` parameter carries, so the pane restores with the query.
function routeLoader({
  request,
  url = new URL(request.url),
}: {
  request: Request;
  url?: URL;
}): null {
  const path = readMailSearchPath(url.pathname);
  if (path.kind !== "search" || path.threadId === undefined)
    throwInboundNotFound();
  return null;
}

export function meta() {
  return [{ title: "Mail" }];
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function SearchThreadRoute() {
  return null;
}
