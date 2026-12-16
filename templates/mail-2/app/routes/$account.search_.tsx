import { replace } from "react-router";

import {
  mailSearchHref,
  mailSearchQueryParamHref,
  readMailSearchPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

// Account-prefixed blank search: `/<email>/search`. The prefix is validated and
// redirected to the canonical `/search?account=...` blank state, where the
// existing connection gate decides whether that account is usable.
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
    path.query !== "" ||
    path.threadId !== undefined ||
    path.accountEmail === undefined
  )
    throwInboundNotFound();
  const queryHref = mailSearchQueryParamHref(url, path.accountEmail);
  if (queryHref !== undefined) return replace(queryHref);
  return replace(
    mailSearchHref({
      query: "",
      search: url.search,
      accountEmail: path.accountEmail,
    }),
  );
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function AccountBlankSearchRoute() {
  return null;
}
