import {
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { storeHubMeta } from "../components/store-site/store-meta";
import { StoreModsPage } from "../components/store-site/store-mods-page";
import { redirectStoreShare } from "../components/store-site/store-share-redirect";
import {
  STORE_SITE_ENABLED,
  storePageLoader,
} from "../components/store-site/store-site-flag";
import type enUS from "../i18n/en-US";
import type { loader as rootLoader } from "../root";

function modsLoader({ request }: Pick<LoaderFunctionArgs, "request">) {
  return redirectStoreShare(request) ?? storePageLoader({ request });
}
export const loader = modsLoader;
export const clientLoader = modsLoader;
export const meta: MetaFunction<typeof loader, { root: typeof rootLoader }> = ({
  loaderData,
  location,
  matches,
  params,
}) =>
  loaderData && STORE_SITE_ENABLED
    ? storeHubMeta(
        location.search,
        true,
        params.locale,
        (matches.at(0)?.loaderData.messages ?? undefined) as
          | Pick<typeof enUS, "guides" | "store">
          | undefined,
      )
    : [{ name: "robots", content: "noindex" }];

export default function ModsIndex() {
  if (!useLoaderData<typeof loader>()) return <h1>404</h1>;
  return <StoreModsPage />;
}
