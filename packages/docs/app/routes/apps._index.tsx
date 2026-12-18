import { withSsrHtmlContentType } from "@agent-native/core/shared";
import {
  redirect,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";

import { StoreApps } from "../components/store-site/store-apps";
import { storeHubMeta } from "../components/store-site/store-meta";
import { storeSharePath } from "../components/store-site/store-pages";
import {
  STORE_SITE_ENABLED,
  isPreview,
  storeRequestEnabled,
  useStoreSite,
} from "../components/store-site/store-site-flag";
import TemplatesPage, {
  loader as loadTemplates,
  meta as templatesMeta,
} from "./templates._index";

function redirectStoreShare(request: Request) {
  if (!STORE_SITE_ENABLED) return;
  const target = storeSharePath(new URL(request.url));
  if (target)
    return withSsrHtmlContentType(redirect(target, 301), { varyByQuery: true });
}

export function loader({ request }: LoaderFunctionArgs) {
  if (!storeRequestEnabled(request)) return loadTemplates();
  return redirectStoreShare(request) ?? null;
}
export function clientLoader({
  request,
  serverLoader,
}: ClientLoaderFunctionArgs) {
  if (!storeRequestEnabled(request)) return serverLoader<typeof loader>();
  return redirectStoreShare(request) ?? null;
}

export const meta: import("react-router").MetaFunction = ({ location }) =>
  STORE_SITE_ENABLED
    ? storeHubMeta(location.search, false)
    : isPreview(location.search)
      ? [{ name: "robots", content: "noindex" }]
      : templatesMeta();

export default function AppsIndex() {
  return useStoreSite() ? <StoreApps /> : <TemplatesPage />;
}
