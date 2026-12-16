import { replace } from "react-router";

import {
  mailSearchHref,
  readMailSearchPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

// Account-prefixed committed search: `/<email>/search/<query>`. The prefix is
// selection context only; it is validated, then the route redirects to the
// canonical `/search/<query>?account=...` path where the existing connection
// gate decides whether that account is usable. Credentials are never read here.
function routeLoader({
  request,
  url = new URL(request.url),
}: {
  request: Request;
  url?: URL;
}): Response {
  const path = readMailSearchPath(url.pathname);
  if (path.kind !== "search" || path.accountEmail === undefined)
    throwInboundNotFound();
  return replace(
    mailSearchHref({
      query: path.query,
      search: url.search,
      accountEmail: path.accountEmail,
      threadId: path.threadId,
    }),
  );
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function AccountSearchRoute() {
  return null;
}
