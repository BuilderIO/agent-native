import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import { sitePathForLocale } from "../components/docs-locale";
import { AppDetail } from "../components/store-site/store-apps";
import { apps, appScreenshots } from "../components/store-site/store-content";
import { screenshotAlt } from "../components/store-site/store-listing-copy";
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
import type { loader as rootLoader } from "../root";
import { SITE_URL } from "../seo";

function loadApp({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const app = apps.find((a) => a.id === params.slug);
  if (!app || !storeRequestEnabled(request)) return data(null, { status: 404 });
  return { app };
}
export const loader = loadApp;
export const clientLoader = loadApp;
export const meta: MetaFunction<typeof loader, { root: typeof rootLoader }> = ({
  loaderData,
  matches,
  params,
}) => {
  if (!loaderData) return [{ name: "robots", content: "noindex" }];
  const { app } = loaderData;
  const messages = matches.at(0)?.loaderData.messages;
  const copy = (messages?.store as typeof enUS.store | undefined) ?? enUS.store;
  const { path, title, description, listed } = storeAppPage(app, copy);
  const shot = appScreenshots(app).at(0);
  const tags = pageMeta(
    title,
    app.name,
    description,
    shot && {
      url: SITE_URL + shot.src,
      width: shot.width,
      height: shot.height,
      alt: screenshotAlt(shot.src, copy) ?? app.name,
    },
  );
  if (!listed || !STORE_SITE_ENABLED || params.locale) {
    return [...tags, { name: "robots", content: "noindex" }];
  }
  const url = SITE_URL + sitePathForLocale(path, params.locale);
  return [
    ...tags,
    markdownAlternate(path),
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
  const { app } = result;
  return <AppDetail app={app} />;
}
