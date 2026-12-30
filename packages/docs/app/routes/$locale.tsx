import { withSsrHtmlContentType } from "@agent-native/core/shared";
import { Outlet, redirect, type LoaderFunctionArgs } from "react-router";

import {
  DEFAULT_DOCS_LOCALE,
  docsLocaleFromSegment,
  sitePathForLocale,
} from "../components/docs-locale";

function loadLocale({ params, url }: LoaderFunctionArgs) {
  const locale = docsLocaleFromSegment(params.locale);
  if (!locale) {
    throw new Response("Not Found", { status: 404 });
  }
  if (locale === DEFAULT_DOCS_LOCALE) {
    const pathname = sitePathForLocale(url.pathname, DEFAULT_DOCS_LOCALE);
    throw withSsrHtmlContentType(
      redirect(`${pathname}${url.search}${url.hash}`, 301),
      { varyByQuery: true },
    );
  }
  return null;
}

export const loader = loadLocale;
export const clientLoader = loadLocale;

export default function LocalizedSiteLayout() {
  return <Outlet />;
}
