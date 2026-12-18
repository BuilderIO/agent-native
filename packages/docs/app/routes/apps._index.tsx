import type {
  ClientLoaderFunctionArgs,
  LoaderFunctionArgs,
} from "react-router";

import { StoreApps } from "../components/store-site/store-apps";
import { storeAppsMeta } from "../components/store-site/store-meta";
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

export function loader({ request }: LoaderFunctionArgs) {
  return storeRequestEnabled(request) ? null : loadTemplates();
}
export function clientLoader({
  request,
  serverLoader,
}: ClientLoaderFunctionArgs) {
  return storeRequestEnabled(request) ? null : serverLoader<typeof loader>();
}

export const meta: import("react-router").MetaFunction = ({ location }) =>
  STORE_SITE_ENABLED || isPreview(location.search)
    ? storeAppsMeta(location.search)
    : templatesMeta();

export default function AppsIndex() {
  return useStoreSite() ? <StoreApps /> : <TemplatesPage />;
}
