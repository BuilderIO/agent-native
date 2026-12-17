import { useLayoutEffect } from "react";

import {
  calendarRouteTitleKey,
  formatCalendarDocumentTitle,
  type PageTitleTranslate,
} from "./calendar-page-title";

export function calendarRoutePageTitle(
  pathname: string,
  searchQuery: string,
  t: PageTitleTranslate,
): string | null {
  const routeKey = calendarRouteTitleKey(pathname);
  return routeKey
    ? t(routeKey, {
        queryString:
          routeKey === "calendarStudio.routeTitle.search" && searchQuery
            ? ` "${searchQuery}"`
            : "",
      })
    : null;
}

export function calendarEventPageTitle(
  event: { title: string; titleMissing?: boolean | undefined } | undefined,
  periodTitle: string,
): string {
  const title = event && !event.titleMissing ? event.title.trim() : "";
  return title || periodTitle;
}

export function useCalendarDocumentTitle({
  pathname,
  searchQuery,
  fallbackTitle,
  t,
}: {
  pathname: string;
  searchQuery: string;
  fallbackTitle: string;
  t: PageTitleTranslate;
}) {
  const pageTitle =
    calendarRoutePageTitle(pathname, searchQuery, t) ?? fallbackTitle;
  const appName = t("calendarStudio.appName");
  useLayoutEffect(() => {
    document.title = formatCalendarDocumentTitle(pageTitle, appName);
  }, [pageTitle, appName]);
}
