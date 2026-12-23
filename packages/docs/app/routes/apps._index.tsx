import { withSsrHtmlContentType } from "@agent-native/core/shared";
import {
  redirect,
  useSearchParams,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";

import { StoreApps } from "../components/store-site/store-apps";
import { storeHubMeta } from "../components/store-site/store-meta";
import { StoreModsPage } from "../components/store-site/store-mods-page";
import { storeSharePath } from "../components/store-site/store-pages";
import {
  STORE_SITE_ENABLED,
  isPreview,
  storeRequestEnabled,
  useStoreSite,
} from "../components/store-site/store-site-flag";
import type enUS from "../i18n/en-US";
import type { loader as rootLoader } from "../root";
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

export const meta: import("react-router").MetaFunction<
  typeof loader,
  { root: typeof rootLoader }
> = ({ location, params, matches }) =>
  STORE_SITE_ENABLED
    ? storeHubMeta(
        location.search,
        false,
        params.locale,
        matches.at(0)?.loaderData.messages as
          | Pick<typeof enUS, "guides" | "store">
          | null
          | undefined,
      )
    : isPreview(location.search)
      ? [{ name: "robots", content: "noindex" }]
      : templatesMeta();

export default function AppsIndex() {
  const store = useStoreSite();
  const [params] = useSearchParams();
  if (!store) return <TemplatesPage />;
  // Direct links to a mod without its own page still use ?tab=mods&mod=.
  return params.get("tab") === "mods" ? <StoreModsPage /> : <StoreApps />;
}
