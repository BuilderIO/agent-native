import {
  inboundWorkspaceLoaderResponse,
  readInboundAccountPath,
  throwInboundNotFound,
} from "../components/mail/mail-workspace-route";

// Supported account-prefixed home link: `/<email>/home`. The prefix is
// validated, then the route redirects to the canonical account-scoped
// `/home?account=...` workspace query, so the email never becomes a route of
// its own.
function routeLoader({ request }: { request: Request }): Response {
  const url = new URL(request.url);
  const parsed = readInboundAccountPath(url.pathname);
  if (!parsed || parsed.segments.length !== 2 || parsed.segments[1] !== "home")
    throwInboundNotFound();
  return inboundWorkspaceLoaderResponse({
    search: url.search,
    accountEmail: parsed.accountEmail,
    rawThreadId: url.searchParams.get("thread") ?? undefined,
  });
}

export const loader = routeLoader;
export const clientLoader = routeLoader;

export default function AccountHomeRoute() {
  return null;
}
