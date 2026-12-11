import {
  BigQueryMaximumBytesBilledError,
  dryRunQuerySchema,
  runQuery,
} from "../../bigquery.js";
import type { SignupsConfig } from "../config.js";
import {
  ContentStepStop,
  contentRunFailureFromError,
  type ContentStep,
} from "../step.js";
import { listContentItems, type ContentItemInput } from "../store.js";
import { BUILDER_BLOG_ORIGIN } from "./builder-blog.js";
import { BACKFILL_DAYS, DailyMetricValues, utcDate } from "./daily-metrics.js";

export const SIGNUPS_FIRST_TOUCH_METRIC = "signups_first_touch";
/** The same first-touch signups, only those from the saved `signupSource`. */
export const SOURCE_SIGNUPS_FIRST_TOUCH_METRIC = "signups_first_touch_source";
export const NEW_VISITORS_METRIC = "new_visitors_first_touch";
export const SIGNUPS_INFLUENCED_METRIC = "signups_influenced";
export const SOURCE_SIGNUPS_INFLUENCED_METRIC = "signups_influenced_source";
export const SIGNUPS_INFLUENCED_ANY_METRIC = "signups_influenced_any_article";
export const SOURCE_SIGNUPS_INFLUENCED_ANY_METRIC =
  "signups_influenced_any_article_source";
export const SOURCE_SIGNUPS_ALL_METRIC = "source_signups_all";
export const SOURCE_SIGNUPS_NO_VISITOR_METRIC = "source_signups_no_visitor";

export const ALL_ARTICLES_ITEM = "all-articles";
export const APP_ITEM_PREFIX = "app:";

const DAY_MS = 24 * 60 * 60 * 1000;
const INFLUENCE_DAYS = 30;
const REPEAT_DAYS = 30;
/** Far more than any day's article and signup pairs; reaching it is a failure. */
const MAX_ROWS = 200_000;

export type SignupsQuery = {
  sql: string;
  startDate: string;
  endDate: string;
  signupsFrom: string;
  countsFrom: string;
};

type SignupsTables = {
  [K in (typeof TABLE_SETTINGS)[number]]: NonNullable<SignupsConfig[K]>;
} & { blogPageviewsTable?: string | null };

const TABLE_SETTINGS = [
  "signupEventsTable",
  "firstPageviewsTable",
  "signupSource",
  "signupsSince",
] as const;

function notSetUp(missing: readonly string[]): ContentStepStop {
  return new ContentStepStop({
    status: "not_configured",
    errorCode: "signups_not_configured",
    errorMessage: `Per-article signups need ${missing.join(", ")} set with configure-content-collection. Measure maxBytesBilled with estimate-content-signups-cost first.`,
  });
}

/** The warehouse settings the join is built from; a dry run needs only these. */
export function signupsTables(config: SignupsConfig): SignupsTables {
  const missing = TABLE_SETTINGS.filter((key) => config[key] === null);
  if (missing.length > 0) throw notSetUp(missing);
  return config as SignupsTables;
}

/**
 * The approved cap. Without one the step is not set up, so a join nobody has
 * priced never runs.
 */
function signupsCap(config: SignupsConfig): number {
  if (config.maxBytesBilled === null) throw notSetUp(["maxBytesBilled"]);
  return config.maxBytesBilled;
}

/**
 * Signups credited to the blog article each person first landed on, by the
 * day of that first visit: DevRel Leaderboard v3's first-touch join, so a
 * window's daily values add up to its total. A later signup still credits
 * the visit's day, so every run recomputes the whole backfill window.
 *
 * Signups are read only from the window's first day (or `signupsSince`, if
 * later): a signup before the first visit isn't first-touch credit, and a
 * fixed lower bound would grow the scan by a day's events every run.
 *
 * `data_through` is the newest first pageview in the window; days after it
 * aren't in the warehouse yet and get no row.
 */
export function buildSignupsQuery(
  config: SignupsTables,
  now: Date,
): SignupsQuery {
  const end = new Date(now.getTime() - DAY_MS);
  const startDate = utcDate(
    new Date(end.getTime() - (BACKFILL_DAYS - 1) * DAY_MS),
  );
  const endDate = utcDate(end);
  const signupsFrom =
    config.signupsSince > startDate ? config.signupsSince : startDate;
  const countsFrom =
    signupsFrom === config.signupsSince
      ? signupsFrom
      : utcDate(
          new Date(
            Date.parse(`${signupsFrom}T00:00:00Z`) + REPEAT_DAYS * DAY_MS,
          ),
        );
  const blog = new URL(BUILDER_BLOG_ORIGIN);
  const escapeRegex = (value: string) =>
    value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const blogPattern = `^https?://(www\\.)?${escapeRegex(blog.hostname.replace(/^www\./, ""))}${escapeRegex(blog.pathname)}`;
  const endExclusive = `TIMESTAMP(DATE_ADD(DATE '${endDate}', INTERVAL 1 DAY))`;
  const fromSource = `JSON_VALUE(data, '$.signupSource') = '${config.signupSource}'`;
  const reads = config.blogPageviewsTable
    ? `, reads AS (
  SELECT LOWER(REGEXP_EXTRACT(url, r'/blog/([^/?#]+)')) AS handle, visitor_id, created_date
  FROM \`${config.blogPageviewsTable}\`
  WHERE REGEXP_CONTAINS(url, r'${blogPattern}') AND is_bot = FALSE
    AND created_date >= TIMESTAMP(DATE_SUB(DATE '${signupsFrom}', INTERVAL ${INFLUENCE_DAYS} DAY)) AND created_date < ${endExclusive}
), read_before AS (
  SELECT DISTINCT r.handle, p.user_id, p.from_source, FORMAT_DATE('%F', DATE(p.signup_at)) AS day
  FROM people p
  JOIN linked s ON s.user_id = p.user_id AND s.signup_at >= p.signup_at AND s.signup_at < ${endExclusive}
  JOIN reads r ON r.visitor_id = s.visitor_id
  WHERE r.handle IS NOT NULL AND r.created_date < p.signup_at
    AND r.created_date >= TIMESTAMP_SUB(p.signup_at, INTERVAL ${INFLUENCE_DAYS} DAY)
)`
    : "";
  const readsThrough = config.blogPageviewsTable
    ? `,
    (SELECT FORMAT_DATE('%F', MAX(DATE(created_date))) FROM reads) AS reads_through`
    : "";
  const readRows = config.blogPageviewsTable
    ? `
  UNION ALL
  SELECT 'read', handle, NULL, NULL, NULL, NULL, NULL, STRING_AGG(FORMAT('%s %d %d', day, signups, source_signups), ',')
  FROM (
    SELECT handle, day, COUNT(DISTINCT user_id) AS signups, COUNT(DISTINCT IF(from_source, user_id, NULL)) AS source_signups
    FROM read_before GROUP BY handle, day
  )
  GROUP BY handle
  UNION ALL
  SELECT 'read_any', NULL, day, COUNT(DISTINCT user_id), COUNT(DISTINCT IF(from_source, user_id, NULL)), NULL, NULL, NULL
  FROM read_before GROUP BY day`
    : "";
  const sql = `WITH signups AS (
  SELECT JSON_VALUE(data, '$.visitorId') AS visitor_id, JSON_VALUE(data, '$.userId') AS user_id, createdDate AS signup_at,
    LOGICAL_OR(${fromSource}) AS from_source,
    MAX(IF(${fromSource}, JSON_VALUE(data, '$.agentNativeApp'), NULL)) AS app
  FROM \`${config.signupEventsTable}\`
  WHERE createdDate >= TIMESTAMP('${signupsFrom}') AND event = 'signup'
  GROUP BY 1, 2, 3
), linked AS (
  SELECT * FROM signups WHERE COALESCE(visitor_id, '') != ''
), user_days AS (
  SELECT user_id, DATE(signup_at) AS day, MIN(signup_at) AS signup_at
  FROM signups
  WHERE user_id IS NOT NULL AND signup_at < ${endExclusive}
  GROUP BY 1, 2
), firsts AS (
  SELECT user_id, signup_at FROM (
    SELECT user_id, day, signup_at, LAG(day) OVER (PARTITION BY user_id ORDER BY day) AS previous_day
    FROM user_days
  )
  WHERE day >= DATE '${countsFrom}' AND (previous_day IS NULL OR previous_day < DATE_SUB(day, INTERVAL ${REPEAT_DAYS} DAY))
), people AS (
  SELECT f.user_id, f.signup_at, LOGICAL_OR(s.from_source) AS from_source,
    ARRAY_AGG(NULLIF(TRIM(s.app), '') IGNORE NULLS ORDER BY s.signup_at LIMIT 1)[SAFE_OFFSET(0)] AS app,
    LOGICAL_OR(COALESCE(s.visitor_id, '') != '') AS has_visitor
  FROM firsts f
  JOIN signups s ON s.user_id = f.user_id AND s.signup_at >= f.signup_at AND s.signup_at < ${endExclusive}
  GROUP BY 1, 2
), visits AS (
  SELECT REGEXP_EXTRACT(url, r'/blog/([^/?#]+)') AS handle, visitor_id, created_date, DATE(created_date) AS day
  FROM \`${config.firstPageviewsTable}\`
  WHERE REGEXP_CONTAINS(url, r'${blogPattern}') AND is_bot = FALSE
    AND created_date >= TIMESTAMP('${startDate}') AND created_date < ${endExclusive}
), visitors AS (
  SELECT handle, FORMAT_DATE('%F', day) AS day, COUNT(DISTINCT visitor_id) AS new_visitors
  FROM visits WHERE handle IS NOT NULL AND COALESCE(visitor_id, '') != ''
  GROUP BY 1, 2
), counts AS (
  SELECT v.handle, FORMAT_DATE('%F', v.day) AS day, COUNT(DISTINCT s.user_id) AS signups,
    COUNT(DISTINCT IF(s.from_source, s.user_id, NULL)) AS source_signups
  FROM visits v JOIN linked s ON s.visitor_id = v.visitor_id AND s.signup_at >= v.created_date
  WHERE v.handle IS NOT NULL
  GROUP BY 1, 2
), apps AS (
  SELECT COALESCE(app, '') AS app, FORMAT_DATE('%F', DATE(signup_at)) AS day, COUNT(*) AS signups,
    COUNTIF(NOT has_visitor) AS no_visitor
  FROM people
  WHERE from_source
  GROUP BY 1, 2
)${reads}, fresh AS (
  SELECT (SELECT FORMAT_DATE('%F', MAX(day)) FROM visits) AS data_through,
    (SELECT FORMAT_DATE('%F', MAX(DATE(signup_at))) FROM signups WHERE signup_at < ${endExclusive}) AS signups_through${readsThrough}
), results AS (
  SELECT 'article' AS kind, v.handle, CAST(NULL AS STRING) AS day, CAST(NULL AS INT64) AS signups,
    CAST(NULL AS INT64) AS source_signups, CAST(NULL AS STRING) AS app, CAST(NULL AS INT64) AS no_visitor,
    STRING_AGG(FORMAT('%s %d %d %d', v.day, v.new_visitors, COALESCE(c.signups, 0), COALESCE(c.source_signups, 0)), ',') AS days
  FROM visitors v LEFT JOIN counts c ON c.handle = v.handle AND c.day = v.day
  GROUP BY v.handle
  UNION ALL
  SELECT 'app', NULL, day, signups, NULL, app, no_visitor, NULL FROM apps${readRows}
)
SELECT f.*, r.kind, r.handle, r.day, r.signups, r.source_signups, r.app, r.no_visitor, r.days
FROM fresh f LEFT JOIN results r ON TRUE`;
  // raw-sql-ok: BigQuery SQL built only from regex-checked table names, source and ISO dates, never sent to the app database.
  return { sql, startDate, endDate, signupsFrom, countsFrom };
}

function costLimited(message: string): ContentStepStop {
  return new ContentStepStop({
    status: "cost_limited",
    errorCode: "signups_bytes_cap",
    errorMessage: message,
  });
}

function appItem(name: string): ContentItemInput {
  const app = name.trim();
  return {
    source: "signups",
    externalId: `${APP_ITEM_PREFIX}${app}`,
    url: null,
    title: app || null,
    author: null,
    authors: [],
    publishedAt: null,
    metadata: {},
  };
}

function allArticlesItem(): ContentItemInput {
  return {
    source: "signups",
    externalId: ALL_ARTICLES_ITEM,
    url: BUILDER_BLOG_ORIGIN,
    title: "All blog articles",
    author: null,
    authors: [],
    publishedAt: null,
    metadata: {},
  };
}

const ARTICLE_DAY = /^(\d{4}-\d{2}-\d{2}) (\d+) (\d+) (\d+)$/;
const READ_DAY = /^(\d{4}-\d{2}-\d{2}) (\d+) (\d+)$/;

function unpackDays(
  row: Record<string, unknown>,
): Array<Record<string, unknown>> {
  if (typeof row.days !== "string") return [row];
  const article = row.kind === "article";
  return row.days.split(",").map((entry) => {
    const match = (article ? ARTICLE_DAY : READ_DAY).exec(entry);
    if (!match) {
      throw new Error(
        `The signups join returned an unreadable day "${entry}" for ${String(row.handle)}; nothing was written.`,
      );
    }
    const [, day, first, second, third] = match;
    return article
      ? {
          ...row,
          day,
          new_visitors: Number(first),
          signups: Number(second),
          source_signups: Number(third),
        }
      : { ...row, day, signups: Number(first), source_signups: Number(second) };
  });
}

export function articleHandle(url: string | null): string | null {
  if (!url) return null;
  const match = /\/blog\/([^/?#]+)/.exec(url);
  return match ? normalizeHandle(match[1]!) : null;
}

export function normalizeHandle(handle: string): string | null {
  try {
    return decodeURIComponent(handle).toLowerCase();
    // coercion-ok: a malformed escape gets the typed null handle, which matches no row
  } catch {
    return null;
  }
}

/** Daily first-touch signups per Builder blog article, behind a bytes cap. */
export const signupsStep: ContentStep = {
  id: "signups",
  async run({ collection, now, signal }) {
    let bytesProcessed: number | null = 0;
    const bytesCap = collection.config.signups.maxBytesBilled;
    try {
      const tables = signupsTables(collection.config.signups);
      const cap = signupsCap(collection.config.signups);
      const articles = await listContentItems(collection, "builder_blog");
      if (articles.length === 0) {
        throw new ContentStepStop({
          status: "not_configured",
          errorCode: "no_content_items",
          errorMessage:
            "No blog articles are collected yet, so there are no articles to credit signups to.",
        });
      }

      const query = buildSignupsQuery(tables, now);
      const estimate = await dryRunQuerySchema(query.sql, {
        ...(signal ? { signal } : {}),
      });
      if (estimate.error) {
        throw new Error(`The signups dry run failed: ${estimate.error}`);
      }
      if (estimate.totalBytesProcessed === undefined) {
        throw new Error(
          "The signups dry run returned no byte estimate, so the cap can't be checked.",
        );
      }
      if (estimate.totalBytesProcessed > cap) {
        throw costLimited(
          `The signups join would scan ${estimate.totalBytesProcessed} bytes, over the ${cap}-byte cap. Nothing ran.`,
        );
      }

      // A submitted query can fail without returning usage; its estimate is not actual usage.
      bytesProcessed = null;
      let result: Awaited<ReturnType<typeof runQuery>>;
      try {
        result = await runQuery(query.sql, {
          maxBytesBilled: cap,
          forceRefresh: true,
          ...(signal ? { signal } : {}),
        });
      } catch (error) {
        if (error instanceof BigQueryMaximumBytesBilledError) {
          throw costLimited(
            `BigQuery stopped the signups join at the ${cap}-byte cap.`,
          );
        }
        throw error;
      }
      bytesProcessed = result.cached ? 0 : (result.bytesProcessed ?? null);
      const rows = result.rows.flatMap(unpackDays);
      if (result.truncated || rows.length >= MAX_ROWS) {
        throw new Error(
          `The signups join returned ${rows.length} rows, more than this step reads; nothing was written.`,
        );
      }

      const byHandle = new Map(
        articles.flatMap((article) => {
          const handle = articleHandle(article.url);
          return handle ? [[handle, article] as const] : [];
        }),
      );
      const influenced = Boolean(tables.blogPageviewsTable);
      const values = new DailyMetricValues();
      const influencedValues = new DailyMetricValues();
      const allArticles = allArticlesItem();
      const totals = new DailyMetricValues();
      const apps = new Map([[APP_ITEM_PREFIX, appItem("")]]);
      const appValues = new DailyMetricValues();
      const text = (value: unknown) =>
        typeof value === "string" ? value : null;
      let dataThrough: string | null = null;
      let signupsThrough: string | null = null;
      let readsThrough: string | null = null;
      for (const row of rows) {
        dataThrough = text(row.data_through) ?? dataThrough;
        signupsThrough = text(row.signups_through) ?? signupsThrough;
        readsThrough = text(row.reads_through) ?? readsThrough;
        if (typeof row.day !== "string") continue;
        if (row.kind === "app") {
          const app = appItem(text(row.app) ?? "");
          const item = apps.get(app.externalId) ?? app;
          apps.set(item.externalId, item);
          appValues.add(
            item,
            row.day,
            SOURCE_SIGNUPS_ALL_METRIC,
            Number(row.signups),
          );
          appValues.add(
            item,
            row.day,
            SOURCE_SIGNUPS_NO_VISITOR_METRIC,
            Number(row.no_visitor),
          );
          continue;
        }
        if (row.kind === "read_any") {
          if (!influenced) continue;
          totals.add(
            allArticles,
            row.day,
            SIGNUPS_INFLUENCED_ANY_METRIC,
            Number(row.signups),
          );
          totals.add(
            allArticles,
            row.day,
            SOURCE_SIGNUPS_INFLUENCED_ANY_METRIC,
            Number(row.source_signups),
          );
          continue;
        }
        if (typeof row.handle !== "string") continue;
        const handle = normalizeHandle(row.handle);
        const article = handle ? byHandle.get(handle) : undefined;
        if (!article) continue;
        if (row.kind === "read") {
          if (!influenced) continue;
          influencedValues.add(
            article,
            row.day,
            SIGNUPS_INFLUENCED_METRIC,
            Number(row.signups),
          );
          influencedValues.add(
            article,
            row.day,
            SOURCE_SIGNUPS_INFLUENCED_METRIC,
            Number(row.source_signups),
          );
          continue;
        }
        values.add(
          article,
          row.day,
          SIGNUPS_FIRST_TOUCH_METRIC,
          Number(row.signups),
        );
        values.add(
          article,
          row.day,
          SOURCE_SIGNUPS_FIRST_TOUCH_METRIC,
          Number(row.source_signups),
        );
        if (row.new_visitors !== undefined && row.new_visitors !== null) {
          values.add(
            article,
            row.day,
            NEW_VISITORS_METRIC,
            Number(row.new_visitors),
          );
        }
      }

      const influencedThrough =
        influenced && signupsThrough && readsThrough
          ? signupsThrough < readsThrough
            ? signupsThrough
            : readsThrough
          : null;
      const storedApps = (await listContentItems(collection, "signups")).filter(
        (item) => item.externalId.startsWith(APP_ITEM_PREFIX),
      );
      const snapshots = [
        ...values.snapshots({
          items: articles,
          metrics: [
            SIGNUPS_FIRST_TOUCH_METRIC,
            SOURCE_SIGNUPS_FIRST_TOUCH_METRIC,
            NEW_VISITORS_METRIC,
          ],
          startDate: query.startDate,
          lastReturnedDate: dataThrough,
        }),
        ...appValues.snapshots({
          items: [...storedApps, ...apps.values()],
          metrics: [
            SOURCE_SIGNUPS_ALL_METRIC,
            SOURCE_SIGNUPS_NO_VISITOR_METRIC,
          ],
          startDate: query.countsFrom,
          lastReturnedDate: signupsThrough,
        }),
        ...influencedValues.snapshots({
          items: articles,
          metrics: [
            SIGNUPS_INFLUENCED_METRIC,
            SOURCE_SIGNUPS_INFLUENCED_METRIC,
          ],
          startDate: query.countsFrom,
          lastReturnedDate: influencedThrough,
        }),
        ...totals.snapshots({
          items: [allArticles],
          metrics: [
            SIGNUPS_INFLUENCED_ANY_METRIC,
            SOURCE_SIGNUPS_INFLUENCED_ANY_METRIC,
          ],
          startDate: query.countsFrom,
          lastReturnedDate: influencedThrough,
        }),
      ];
      const items = [
        ...(signupsThrough ? apps.values() : []),
        ...(influencedThrough ? [allArticles] : []),
      ];
      return {
        items,
        snapshots,
        outcome: {
          bytesProcessed,
          bytesCap: cap,
          rowCount: snapshots.length,
          windowStart: query.startDate,
          windowEnd: dataThrough,
        },
      };
    } catch (error) {
      throw new ContentStepStop({
        ...contentRunFailureFromError(error),
        bytesProcessed,
        bytesCap,
      });
    }
  },
};
