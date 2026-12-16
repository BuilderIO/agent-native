import { replace } from "react-router";

import {
  mailSearchHref,
  readMailSearchPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

// Account-prefixed committed search with the open thread in the tail:
// `/<email>/search/<query>/thread/<id>`. Same validation and redirect as the
// unprefixed link, preserving the tail as workspace state.
function routeLoader({
  request,
  url = new URL(request.url),
}: {
  request: Request;
  url?: URL;
}): Response {
  const path = readMailSearchPath(url.pathname);
  if (
    path.kind !== "search" ||
    path.accountEmail === undefined ||
    path.threadId === undefined
  )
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

export default function AccountSearchThreadRoute() {
  return null;
}
