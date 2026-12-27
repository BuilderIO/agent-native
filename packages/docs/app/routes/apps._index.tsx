import { lazy, Suspense } from "react";
import {
  useSearchParams,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";

import { StoreApps } from "../components/store-site/store-apps-catalog";
import { storeHubMeta } from "../components/store-site/store-meta";
import { redirectStoreShare } from "../components/store-site/store-share-redirect";
import {
  STORE_SITE_ENABLED,
  isPreview,
  storeRequestEnabled,
  useStoreSite,
} from "../components/store-site/store-site-flag";
import type enUS from "../i18n/en-US";
import { socialCard } from "../lib/social-card.server";
import { templatesMeta } from "../lib/templates-meta";
import type { loader as rootLoader } from "../root";

const LazyStoreModsPage = lazy(() =>
  import("../components/store-site/store-mods-page").then((mod) => ({
    default: mod.StoreModsPage,
  })),
);
const LazyTemplatesPage = lazy(() => import("./templates._index"));

export function loader({ request }: LoaderFunctionArgs) {
  if (!storeRequestEnabled(request)) {
    return import("./templates._index").then((mod) => mod.loader());
  }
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
  if (!store) {
    return (
      <Suspense fallback={null}>
        <LazyTemplatesPage />
      </Suspense>
    );
  }
  // The Store preview keeps its query, so this tab isn't redirected there.
  if (params.get("tab") === "mods") {
    return (
      <Suspense fallback={null}>
        <LazyStoreModsPage />
      </Suspense>
    );
  }
  return <StoreApps />;
}
