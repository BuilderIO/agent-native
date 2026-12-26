import {
  useSearchParams,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";

import { StoreApps } from "../components/store-site/store-apps";
import { storeHubMeta } from "../components/store-site/store-meta";
import { StoreModsPage } from "../components/store-site/store-mods-page";
import { redirectStoreShare } from "../components/store-site/store-share-redirect";
import {
  STORE_SITE_ENABLED,
  isPreview,
  storeRequestEnabled,
  useStoreSite,
} from "../components/store-site/store-site-flag";
import type enUS from "../i18n/en-US";
import { socialCard } from "../lib/social-card.server";
import type { loader as rootLoader } from "../root";
import TemplatesPage, {
  loader as loadTemplates,
  meta as templatesMeta,
} from "./templates._index";

export function loader({ request }: LoaderFunctionArgs) {
  if (!storeRequestEnabled(request)) return loadTemplates();
  return redirectStoreShare(request) ?? { card: socialCard("/apps/") };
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
> = ({ loaderData, location, params, matches }) =>
  STORE_SITE_ENABLED
    ? storeHubMeta(
        location.search,
        false,
        params.locale,
        matches.at(0)?.loaderData.messages as
          | Pick<typeof enUS, "guides" | "store">
          | null
          | undefined,
        loaderData && "card" in loaderData ? loaderData.card : undefined,
      )
    : isPreview(location.search)
      ? [{ name: "robots", content: "noindex" }]
      : templatesMeta();

export default function AppsIndex() {
  const store = useStoreSite();
  const [params] = useSearchParams();
  if (!store) return <TemplatesPage />;
  // The Store preview keeps its query, so this tab isn't redirected there.
  return params.get("tab") === "mods" ? <StoreModsPage /> : <StoreApps />;
}
