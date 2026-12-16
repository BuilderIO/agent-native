import { appPath } from "@agent-native/core/client/api-path";
import { Outlet, useLocation } from "react-router";

import { LazyMailWorkspace } from "../components/mail/LazyMailWorkspace";
import { readMailSearchPath } from "../components/mail/mail-workspace-route";

const WORKSPACE_CHUNK_PATH = "/app/components/mail/MailWorkspace.tsx";
const SEARCH_ROUTE_CHUNK_PATH = "/app/routes/search.$query.tsx?import";

export function links() {
  return import.meta.env.DEV
    ? [
        {
          rel: "modulepreload",
          href: appPath(WORKSPACE_CHUNK_PATH),
          crossOrigin: "anonymous",
        },
        {
          rel: "modulepreload",
          href: appPath(SEARCH_ROUTE_CHUNK_PATH),
          crossOrigin: "anonymous",
        },
      ]
    : [];
}

export default function MailWorkspaceRoute() {
  const { pathname } = useLocation();
  return (
    <>
      <LazyMailWorkspace
        showFirstRun={readMailSearchPath(pathname).kind !== "search"}
      />
      <Outlet />
    </>
  );
}
