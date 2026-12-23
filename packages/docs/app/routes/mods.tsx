import { withSsrHtmlContentType } from "@agent-native/core/shared";
import { redirect, type LoaderFunctionArgs } from "react-router";

import { canonicalPathForPath } from "../components/docs-seo";

export function loader({ request }: LoaderFunctionArgs) {
  const url = new URL(request.url);
  const pathname = canonicalPathForPath(
    url.pathname.replace(/\/mods\/?$/, "/apps/mods/"),
  );
  return withSsrHtmlContentType(redirect(pathname + url.search, 301), {
    varyByQuery: true,
  });
}

export default function Mods() {
  return null;
}
