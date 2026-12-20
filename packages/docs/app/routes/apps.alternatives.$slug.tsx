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
  const searchTitle =
    locale === "en-US" && params.slug
      ? comparisonTitles[params.slug]
      : undefined;
  const documentTitle = searchTitle ?? title + " | Agent-Native";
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

// English search titles name the task or limitation a reader can check on the page.
// Keep clients, demos and products with separate usage costs distinct.
const comparisonTitles: Record<string, string> = {
  photoshop: "Free Photoshop alternatives: PhotoCraft’s 26-file PSD test",
  lightroom: "LightCraft as a free Lightroom alternative for RAW photos",
  illustrator:
    "Free Illustrator alternatives for SVG, PDF and editable artwork",
  word: "WordCraft as a free Microsoft Word alternative: 20 DOCX files",
  acrobat: "A free Adobe Acrobat alternative for scans: PdfCraft OCR",
  excel: "Free Excel alternatives: XLSX files, formulas and VBA limits",
  autocad: "CADCraft as a free AutoCAD alternative for 2D drawings",
  dropbox: "Syncthing as a free Dropbox alternative for syncing devices",
  "after-effects":
    "Free After Effects alternatives for animation and video titles",
  powerpoint: "Free PowerPoint alternatives: editing and sharing PPTX files",
  indesign: "DesignCraft as a free InDesign alternative: INDD and IDML support",
  capcut: "FilmCraft as a free CapCut alternative: captions and MP4 export",
  "premiere-pro":
    "A free Premiere Pro alternative: editing and exporting in FilmCraft",
  solidworks: "A free SolidWorks alternative for 3D modeling and STL export",
  loom: "A free Loom alternative for screen recording and subtitles",
  lucidchart:
    "Free Lucidchart alternatives for flowcharts and database diagrams",
  figma: "Free Figma alternatives: 25 FIG files in FigCraft and OpenPencil",
  miro: "Free Miro alternatives for whiteboards and diagrams",
  notion: "Free Notion alternatives for notes, Markdown and local files",
  chatgpt: "Is Open WebUI free? Local models, API costs and ChatGPT imports",
  "vs-code": "VS Code alternatives: startup, editing and save benchmarks",
};
