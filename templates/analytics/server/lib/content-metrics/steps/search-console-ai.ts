import { querySearchAnalytics } from "../../search-console.js";
import { searchConsoleConfigFingerprint } from "../config.js";
import { ContentStepStop, type ContentStep } from "../step.js";
import {
  lastSucceededContentRun,
  listContentItems,
  type ContentItemInput,
  type StoredContentItem,
} from "../store.js";
import {
  addDays,
  DailyMetricValues,
  monthsEndingOn,
  pageKey,
  utcDate,
} from "./daily-metrics.js";
import {
  MAX_ROWS_PER_SITE,
  newSearchConsolePage,
  requestRanges,
  sitePageRegex,
} from "./search-console.js";

export const SEARCH_CONSOLE_AI_CLICKS_METRIC = "search_console_ai_clicks";
export const SEARCH_CONSOLE_AI_IMPRESSIONS_METRIC =
  "search_console_ai_impressions";
/** Search Console has no generative AI data before this day. */
export const SEARCH_CONSOLE_AI_FIRST_DAY = "2026-05-18";
const SEARCH_CONSOLE_MONTHS_KEPT = 16;
const LOOKBACK_DAYS = 5;

/**
 * Daily clicks and impressions per page from Google's generative AI results:
 * AI Overviews and AI Mode together, which the API doesn't separate. The
 * `search_console` metrics already include this traffic.
 */
export const searchConsoleAiStep: ContentStep = {
  id: "search_console_ai",
  async run({ collection, now, signal }) {
    const sites = collection.config.searchConsole.sites;
    const configFingerprint = searchConsoleConfigFingerprint(sites);
    if (sites.length === 0) {
      throw new ContentStepStop({
        status: "not_configured",
        errorCode: "no_search_console_sites",
        errorMessage: "No Search Console properties are set for collection.",
      });
    }

    // An empty answer means no AI traffic only on a day that is final, and
    // the page-level step is what knows which days are.
    const pages = await lastSucceededContentRun(collection, "search_console");
    if (!pages?.windowEnd || pages.configFingerprint !== configFingerprint) {
      throw new ContentStepStop({
        status: "not_configured",
        errorCode: "waiting_for_search_console_pages",
        errorMessage:
          "Waiting for Search Console's daily page numbers, which say which days are final.",
      });
    }
    const yesterday = utcDate(new Date(now.getTime() - 24 * 60 * 60 * 1000));
    const endDate = pages.windowEnd < yesterday ? pages.windowEnd : yesterday;
    const previous = await lastSucceededContentRun(
      collection,
      "search_console_ai",
    );
    const oldest = monthsEndingOn(endDate, SEARCH_CONSOLE_MONTHS_KEPT);
    const firstDay =
      oldest > SEARCH_CONSOLE_AI_FIRST_DAY
        ? oldest
        : SEARCH_CONSOLE_AI_FIRST_DAY;
    let startDate = firstDay;
    if (
      previous?.windowEnd &&
      previous.configFingerprint === configFingerprint
    ) {
      const uncovered = addDays(previous.windowEnd, 1);
      const lookback = addDays(endDate, -(LOOKBACK_DAYS - 1));
      const next = uncovered < lookback ? uncovered : lookback;
      if (next > firstDay) startDate = next;
    }

    const [articles, knownPages] = await Promise.all([
      listContentItems(collection, "builder_blog"),
      listContentItems(collection, "search_console"),
    ]);
    const byKey = new Map<string, StoredContentItem>();
    for (const item of [...knownPages, ...articles]) {
      const key = item.url ? pageKey(item.url) : null;
      if (key) byKey.set(key, item);
    }

    const newPages = new Map<string, ContentItemInput>();
    const values = new DailyMetricValues();
    // Overlapping properties measure the same traffic, so the first configured
    // property returning a page's day owns it.
    const dayOwners = new Map<string, number>();
    for (const [siteIndex, site] of sites.entries()) {
      const pageRegex = sitePageRegex(site);
      for (const range of requestRanges({ startDate, endDate })) {
        for (const row of await querySearchAnalytics({
          siteUrl: site.siteUrl,
          startDate: range.startDate,
          endDate: range.endDate,
          dimensions: ["date", "page"],
          scope: "generativeAi",
          ...(pageRegex ? { pageRegex } : {}),
          maxRows: MAX_ROWS_PER_SITE,
          ...(signal ? { signal } : {}),
        })) {
          const [date, page] = row.keys;
          const key = page ? pageKey(page) : null;
          if (!date || !page || !key) continue;
          const day = `${date}\u0000${key}`;
          const owner = dayOwners.get(day) ?? siteIndex;
          if (owner !== siteIndex) continue;
          dayOwners.set(day, siteIndex);
          let item = byKey.get(key);
          if (!item) {
            const created = newSearchConsolePage(key, page, site.siteUrl);
            byKey.set(key, created);
            newPages.set(key, created);
            item = created;
          }
          values.add(item, date, SEARCH_CONSOLE_AI_CLICKS_METRIC, row.clicks);
          values.add(
            item,
            date,
            SEARCH_CONSOLE_AI_IMPRESSIONS_METRIC,
            row.impressions,
          );
        }
      }
    }

    const snapshots = values.snapshots({
      items: [],
      metrics: [
        SEARCH_CONSOLE_AI_CLICKS_METRIC,
        SEARCH_CONSOLE_AI_IMPRESSIONS_METRIC,
      ],
      startDate,
      lastReturnedDate: endDate,
      fillMissing: false,
    });
    return {
      items: [...newPages.values()],
      snapshots,
      outcome: {
        rowCount: snapshots.length,
        windowStart: startDate,
        windowEnd: endDate,
        configFingerprint,
      },
    };
  },
};
