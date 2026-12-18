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
import { withDefaultSocialImage } from "../seo";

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
  return comparisonPage(locale, messages, guide);
}

export const meta: MetaFunction<typeof loader> = ({ loaderData: page }) => {
  if (!page) return [{ name: "robots", content: "noindex" }];
  const { title, description, path, locale, questions, items } = page;
  const site = "https://www.agent-native.com";
  const url = (path: string) => site + sitePathForLocale(path, locale);
  const crumbs: [string, string][] = [
    [page.appsLabel, "/apps"],
    [page.hub, alternativesPath],
  ];
  if (questions.length) crumbs.push([title, path]);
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
          "@type": questions.length ? "SoftwareApplication" : "WebPage",
          name: item.name,
          url: url(item.path),
          image: site + item.image,
          description: item.features?.join(". ") ?? item.description,
        },
      })),
    },
    ...(questions.length
      ? [
          {
            "@type": "FAQPage",
            mainEntity: questions.map(({ q, a }) => ({
              "@type": "Question",
              name: q,
              acceptedAnswer: { "@type": "Answer", text: a },
            })),
          },
        ]
      : []),
  ];
  return withDefaultSocialImage(
    [
      { title: title + " | Agent-Native" },
      { name: "description", content: description },
      { property: "og:image", content: site + page.shot.src },
      { property: "og:image:width", content: String(page.shot.width) },
      { property: "og:image:height", content: String(page.shot.height) },
      { property: "og:image:alt", content: page.imageAlt },
      { name: "twitter:image", content: site + page.shot.src },
      { name: "twitter:image:alt", content: page.imageAlt },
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
    site + page.shot.src,
  );
};

export default function Alternatives() {
  const page = useLoaderData<typeof loader>();
  if (!page) return <h1>404</h1>;
  return <StoreAlternatives page={page} />;
}
