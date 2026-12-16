import { replace } from "react-router";

import {
  mailSearchQueryParamHref,
  readMailSearchPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

export { shouldRevalidateWorkspaceRoute as shouldRevalidate } from "../components/mail/mail-workspace-route";

// Bare `/search` is the explicit blank committed-search state: search mode is
// open with an empty field, no unfiltered inbox request is issued, and it stays
// blank on reload until a valid submit commits `/search/<encoded query>`.
function routeLoader({
  request,
  url = new URL(request.url),
}: {
  request: Request;
  url?: URL;
}): Response | null {
  const path = readMailSearchPath(url.pathname);
  if (
    path.kind !== "search" ||
    path.query !== "" ||
    path.threadId !== undefined
  )
    throwInboundNotFound();
  // `/search?q=<query>` is a legacy link shape; replace it with the canonical
  // committed-search path.
  const href = mailSearchQueryParamHref(url);
  return href === undefined ? null : replace(href);
}

export function meta() {
  return [{ title: "Mail" }];
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function BlankSearchRoute() {
  return null;
}
