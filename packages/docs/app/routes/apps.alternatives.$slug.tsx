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
import { searchTitles } from "../components/store-site/search-titles";
import { StoreAlternatives } from "../components/store-site/store-alternatives";
import {
  alternatives,
  alternativesPath,
} from "../components/store-site/store-alternatives-data";
import { comparisonPage } from "../components/store-site/store-comparison";
import { separateTests } from "../components/store-site/store-fieldwork";
import { storeRequestEnabled } from "../components/store-site/store-site-flag";
import { loadDocsMessages } from "../i18n";
import { localizedFeatureRows } from "../lib/feature-rows.server";
import { loadGuideI18n } from "../lib/guides-i18n.server";
import { localeAlternates } from "../lib/site-content-seo";
import { socialCard } from "../lib/social-card.server";
import { guideScores, pageOrders } from "../lib/store-report.server";
import { SITE_URL, storeSocialImageMeta, withDefaultSocialImage } from "../seo";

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
  const report = guide ? guideScores(guide) : undefined;
  const localized =
    guide && locale !== "en-US"
      ? localizedFeatureRows(locale, guide.slug, report?.fieldwork?.grid)
      : {};
  // Stage 2 loader (PR 0: load-only, no behavior change until locale JSON lands).
  const i18nBundle = guide
    ? loadGuideI18n(locale, "comparison", guide.slug)
    : null;
  void i18nBundle;
  return {
    card: socialCard(guide?.path ?? alternativesPath),
    ...comparisonPage(locale, messages, guide, pageOrders()),
    fieldwork:
      report?.fieldwork && locale !== "en-US"
        ? { ...report.fieldwork, trial: undefined, additionalTrials: [] }
        : report?.fieldwork,
    scores: report?.rows,
    originalScores: report?.originalScores,
    featureNames: localized.featureNames,
    appendixNames: localized.appendixNames,
    separateTests: report?.fieldwork?.trial
      ? separateTests(
          report.fieldwork.trial,
          report.fieldwork.additionalTrials ?? [],
        )
      : null,
    timedVersions: report?.fieldwork?.trial?.timedVersions ?? [],
    speedNotes:
      locale === "en-US"
        ? []
        : (report?.fieldwork?.trial?.translatedNotes ?? []),
  };
}

export const meta: MetaFunction<typeof loader> = ({
  loaderData: page,
  params,
}) => {
  if (!page) return [{ name: "robots", content: "noindex" }];
  const { title, searchDescription: description, path, locale, items } = page;
  const searchTitle = locale === "en-US" ? searchTitles[path] : undefined;
  // Without its own search title, a page uses its heading and an ending.
  const ending =
    locale === "en-US" && params.slug === "photoshop"
      ? "PhotoCraft vs. Compositor"
      : "Agent-Native";
  const documentTitle = searchTitle ?? title + " | " + ending;
  const sharedTitle = searchTitle ?? title;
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
  return withDefaultSocialImage([
    { title: documentTitle },
    { name: "description", content: description },
    { name: "robots", content: "max-image-preview:large" },
    { property: "og:title", content: sharedTitle },
    { property: "og:type", content: params.slug ? "article" : "website" },
    { property: "og:locale", content: locale.replace("-", "_") },
    ...DOCS_LOCALES.filter((other) => other !== locale).map((other) => ({
      property: "og:locale:alternate",
      content: other.replace("-", "_"),
    })),
    ...storeSocialImageMeta(page.card, title),
    { name: "twitter:title", content: sharedTitle },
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
  ]);
};

export default function Alternatives() {
  const page = useLoaderData<typeof loader>();
  if (!page) return <h1>404</h1>;
  return <StoreAlternatives page={page} />;
}
