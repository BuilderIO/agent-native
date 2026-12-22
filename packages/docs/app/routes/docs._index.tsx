import { withSsrHtmlContentType } from "@agent-native/core/shared";
import {
  redirect,
  useLoaderData,
  useParams,
  type ClientLoaderFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";

import { gettingStartedTabFromSearch } from "../components/blocks/getting-started-paths";
import DocContent from "../components/DocContent";
import {
  hasLocalizedDoc,
  loadDocRespectingDraftVisibility,
  preloadDocBlocksForDoc,
  type DocEntry,
} from "../components/docs-content";
import {
  DEFAULT_DOCS_LOCALE,
  DOCS_HOME_SLUG,
  docsLocaleFromSegment,
  docsPathForSlug,
} from "../components/docs-locale";
import { docsMarkdownPathForDoc } from "../components/docs-seo";
import DocsLayout from "../components/DocsLayout";
import DocTranslationBanner from "../components/DocTranslationBanner";
import { withDefaultSocialImage, withDocsSocialImage } from "../seo";

function routeLocale(params: LoaderFunctionArgs["params"]) {
  return docsLocaleFromSegment(params.locale) ?? DEFAULT_DOCS_LOCALE;
}

export async function loader({
  params,
  url,
}: LoaderFunctionArgs): Promise<DocEntry> {
  const locale = routeLocale(params);
  if (gettingStartedTabFromSearch(url.search) === "cloud") {
    // oxlint-disable-next-line typescript/only-throw-error -- React Router redirects by throwing a Response.
    throw withSsrHtmlContentType(
      redirect(`${docsPathForSlug("getting-started", locale)}?tab=cloud`, 301),
    );
  }
  const doc = await loadDocRespectingDraftVisibility(DOCS_HOME_SLUG, locale);
  if (!doc) {
    // oxlint-disable-next-line typescript/only-throw-error -- React Router renders a thrown Response as a 404.
    throw new Response("Not Found", { status: 404 });
  }
  return doc;
}

export async function clientLoader({ serverLoader }: ClientLoaderFunctionArgs) {
  const doc = (await serverLoader()) as DocEntry;
  return preloadDocBlocksForDoc(doc);
}

export const meta = ({
  data,
  loaderData,
}: { data?: DocEntry; loaderData?: DocEntry } = {}) => {
  const doc = data ?? loaderData;
  if (!doc) {
    return withDefaultSocialImage([{ title: "Not Found — Agent-Native" }]);
  }
  return withDocsSocialImage(
    [
      { title: doc.title },
      { name: "description", content: doc.description },
      { property: "og:title", content: doc.title },
      { property: "og:description", content: doc.description },
      { property: "og:type", content: "website" },
    ],
    doc.title,
  );
};

export default function DocsHome() {
  const doc = useLoaderData<typeof loader>();
  const locale = routeLocale(useParams());

  return (
    <DocsLayout
      markdownUrl={docsMarkdownPathForDoc(doc.slug, locale) ?? undefined}
    >
      <DocContent markdown={doc.body} locale={locale} />
      {locale !== DEFAULT_DOCS_LOCALE && hasLocalizedDoc(locale, doc.slug) && (
        <DocTranslationBanner
          originalHref={docsPathForSlug(doc.slug, DEFAULT_DOCS_LOCALE)}
        />
      )}
    </DocsLayout>
  );
}
