import {
  data,
  useLoaderData,
  type LoaderFunctionArgs,
  type MetaFunction,
} from "react-router";

import {
  DEFAULT_DOCS_LOCALE,
  DOCS_LOCALES,
  docsLocaleFromSegment,
  sitePathForLocale,
} from "../components/docs-locale";
import { StoreAlternatives } from "../components/store-site/store-alternatives";
import {
  alternatives,
  alternativesPath,
} from "../components/store-site/store-alternatives-data";
import { comparisonPage } from "../components/store-site/store-comparison";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { loadDocsMessages } from "../i18n";
import { localeAlternates } from "../lib/site-content-seo";
import { storeFieldwork } from "../lib/store-fieldwork.server";
import { SITE_URL, withDefaultSocialImage } from "../seo";

export async function loader({
  params,
  request,
}: Pick<LoaderFunctionArgs, "params" | "request">) {
  const guide = alternatives.find((item) => item.slug === params.slug);
  const locale = params.locale
    ? docsLocaleFromSegment(params.locale)
    : DEFAULT_DOCS_LOCALE;
  if (!locale || (params.slug && !guide) || !storeRequestEnabled(request))
    return data(null, { status: 404 });
  const messages = await loadDocsMessages(locale);
  if (!messages) throw new Error("Missing catalog for " + locale);
  return {
    ...comparisonPage(locale, messages, guide),
    fieldwork: storeFieldwork(locale, guide?.slug),
  };
}

export const meta: MetaFunction<typeof loader> = ({
  loaderData: page,
  params,
}) => {
  if (!page) return [{ name: "robots", content: "noindex" }];
  const { title, description, path, locale, items } = page;
  // Only describe evidence shown in this edition. Keep the H1 and share cards short.
  const evidenceTitles: Record<string, string> = {
    photoshop: "Features, speed and user feedback",
    figma: "Features, file imports and user feedback",
    miro: "Features, export speed and user feedback",
    "vs-code": "Features, speed and user feedback",
  };
  const evidence =
    locale === "en-US" &&
    params.slug &&
    (evidenceTitles[params.slug] ??
      (page.fieldwork?.feedback?.length
        ? "Features and user feedback"
        : undefined));
  const documentTitle = evidence
    ? title + ": " + evidence
    : title + " | Agent-Native";
  const image =
    SITE_URL + "/store-preview/social/" + (params.slug ?? "index") + ".jpg";
  const imageAlt = params.slug
    ? items
        .filter((item) => !item.image.startsWith("/store-preview/icons/"))
        .slice(0, 3)
        .map((item) => item.name)
        .join(", ")
    : "PhotoCraft, FigCraft, Excalidraw";
  const url = (path: string) => SITE_URL + sitePathForLocale(path, locale);
  const crumbs: [string, string][] = [
    [page.appsLabel, "/apps"],
    [page.hub, alternativesPath],
  ];
  if (page.path !== alternativesPath) crumbs.push([title, path]);
  const graph = [
    {
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map(([name, href], i) => ({
        "@type": "ListItem",
        position: i + 1,
        name,
        item: url(href),
      })),
    },
    {
      "@type": "ItemList",
      name: title,
      itemListElement: items.map((item, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type":
            page.path !== alternativesPath ? "SoftwareApplication" : "WebPage",
          name: item.name,
          url: url(item.path),
          image: SITE_URL + item.image,
          description: item.features?.join(". ") ?? item.description,
        },
      })),
    },
  ];
  return withDefaultSocialImage(
    [
      { title: documentTitle },
      { name: "description", content: description },
      { name: "robots", content: "max-image-preview:large" },
      { property: "og:title", content: title },
      { property: "og:type", content: params.slug ? "article" : "website" },
      { property: "og:locale", content: locale.replace("-", "_") },
      ...DOCS_LOCALES.filter((other) => other !== locale).map((other) => ({
        property: "og:locale:alternate",
        content: other.replace("-", "_"),
      })),
      { property: "og:image", content: image },
      { property: "og:image:secure_url", content: image },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: imageAlt },
      { name: "twitter:image", content: image },
      { name: "twitter:image:alt", content: imageAlt },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      {
        tagName: "link",
        rel: "alternate",
        type: "text/markdown",
        href: url(path).slice(0, -1) + ".md",
      },
      ...localeAlternates(path, DOCS_LOCALES),
      {
        "script:ld+json": { "@context": "https://schema.org", "@graph": graph },
      },
    ],
    image,
  );
};

export default function Alternatives() {
  const page = useLoaderData<typeof loader>();
  if (!page) return <h1>404</h1>;
  return <StoreAlternatives page={page} />;
}
