import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { DOCS_LOCALES, sitePathForLocale } from "../components/docs-locale";
import { loadGuides } from "../components/store-site/guides/load";
import { searchTitles } from "../components/store-site/search-titles";
import { AppDetail } from "../components/store-site/store-app-detail";
import { StoreCommunityAppDetailPage } from "../components/store-site/store-community-app-detail";
import { isCommunityAppSlug } from "../components/store-site/store-community-apps";
import {
  type App,
  apps,
  appScreenshots,
} from "../components/store-site/store-content";
import {
  pageMeta,
  markdownAlternate,
  storeBreadcrumbs,
} from "../components/store-site/store-meta";
import { storeAppPage } from "../components/store-site/store-pages";
import {
  STORE_SITE_ENABLED,
  storeRequestEnabled,
} from "../components/store-site/store-site-flag";
import enUS from "../i18n/en-US";
import { localeAlternates } from "../lib/site-content-seo";
import { socialCard } from "../lib/social-card.server";
import type { loader as rootLoader } from "../root";
import { SITE_URL } from "../seo";

export type AppRouteLoaderData =
  | { app: App; card?: string }
  | { communitySlug: string }
  | ReturnType<typeof data<null>>;

function findApp({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">): AppRouteLoaderData {
  if (!storeRequestEnabled(request)) return data(null, { status: 404 });
  const app = apps.find((a) => a.id === params.slug);
  if (app) return { app };
  // Community app slugs resolve against the live Labs directory after hydration.
  // Anything else stays a 404 instead of guessing at a listing.
  const slug = params.slug ?? "";
  if (isCommunityAppSlug(slug)) return { communitySlug: slug };
  return data(null, { status: 404 });
}

export async function clientLoader(
  args: Pick<LoaderFunctionArgs, "params" | "request">,
) {
  await loadGuides(new URL(args.request.url).pathname);
  return findApp(args);
}

export function loader(
  args: Pick<LoaderFunctionArgs, "params" | "request">,
): AppRouteLoaderData {
  const result = findApp(args);
  if (!("app" in result)) return result;
  const page = storeAppPage(result.app);
  const card = socialCard(page.path);
  return { ...result, ...(card && { card }) };
}
export const meta: MetaFunction<typeof loader, { root: typeof rootLoader }> = ({
  loaderData,
  matches,
  params,
}) => {
  if (!loaderData || !("app" in loaderData))
    return [{ name: "robots", content: "noindex" }];
  const { app } = loaderData;
  const messages = matches.at(0)?.loaderData.messages;
  const copy = (messages?.store as typeof enUS.store | undefined) ?? enUS.store;
  const { path, title, description, listed } = storeAppPage(app, copy);
  const searchTitle = params.locale ? undefined : searchTitles[path];
  const tags = pageMeta(
    searchTitle ?? title,
    app.name,
    description,
    loaderData.card,
  );
  if (!listed || !STORE_SITE_ENABLED) {
    return [...tags, { name: "robots", content: "noindex" }];
  }
  const url = SITE_URL + sitePathForLocale(path, params.locale);
  return [
    ...tags,
    // Markdown copies exist in English only.
    ...(params.locale ? [] : [markdownAlternate(path)]),
    ...localeAlternates(path, DOCS_LOCALES),
    {
      "script:ld+json": {
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "SoftwareApplication",
            name: app.name,
            description,
            url,
            screenshot: appScreenshots(app).map(({ src }) => SITE_URL + src),
          },
          storeBreadcrumbs([
            [copy.all, SITE_URL + sitePathForLocale("/apps", params.locale)],
            [app.name, url],
          ]),
        ],
      },
    },
  ];
};
export default function Detail() {
  const result = useLoaderData<typeof loader>();
  if (!result) return <h1>404</h1>;
  if ("communitySlug" in result) {
    return <StoreCommunityAppDetailPage slug={result.communitySlug} />;
  }
  const { app } = result;
  return <AppDetail app={app} />;
}
