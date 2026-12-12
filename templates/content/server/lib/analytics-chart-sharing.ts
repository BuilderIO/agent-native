import { fail } from "@agent-native/core/action";
import { getDbExec } from "@agent-native/core/db";
import { isOrgMember } from "@agent-native/core/org";
import { getRequestOrgId } from "@agent-native/core/server/request-context";
import {
  checkEmbedAudience,
  type EmbedVisibility,
} from "@agent-native/core/shared";

import {
  ANALYTICS_CHART_TAG,
  analyticsChartsWiderThan,
} from "../../shared/analytics-chart-block.js";
import { analyticsChartsInBody } from "../../shared/analytics-charts-in-body.js";

/**
 * Refuses to open a page to `audience` when a table it holds would reach
 * more people than the table's dashboard. Charts and metrics only warn, in
 * the share dialog; tables list rows about named customers and accounts.
 * Pass a function to work out the audience only for a page holding charts.
 */
export async function assertAnalyticsTablesFitAudience(
  content: unknown,
  audience: EmbedVisibility | (() => Promise<EmbedVisibility>),
): Promise<void> {
  if (typeof content !== "string") return;
  const { charts, unreadable } = await analyticsChartsInBody(content);
  if (charts.length === 0 && unreadable === 0) return;
  const visibility =
    typeof audience === "function" ? await audience() : audience;
  if (visibility === "private") return;
  const { block } = analyticsChartsWiderThan(visibility, charts);
  if (block.length === 0) {
    if (unreadable === 0) return;
    fail(
      "This page has an Analytics chart that can't be read, so there's no telling who may see its numbers. Remove it, or add it again from Analytics.",
      { errorCode: "analytics_chart_unreadable", statusCode: 409 },
    );
  }
  const titles = [...new Set(block.map((chart) => chart.dashboard.title))];
  fail(
    `This page has ${block.length === 1 ? "a table" : `${block.length} tables`} from ${titles.length === 1 ? `the ${titles[0]} dashboard` : `the ${titles.join(", ")} dashboards`}, which fewer people can open. A table can't reach more people than its dashboard. Remove it, or share the dashboard more widely in Analytics first.`,
    { errorCode: "analytics_table_wider_than_dashboard", statusCode: 409 },
  );
}

function storedDashboard(metadataJson: unknown): {
  title: string;
  audience: EmbedVisibility | null;
} {
  let metadata: unknown = null;
  try {
    metadata =
      typeof metadataJson === "string" ? JSON.parse(metadataJson) : null;
    // coercion-ok: unreadable metadata names no dashboard, which counts as the narrowest audience
  } catch {
    metadata = null;
  }
  const record =
    metadata && typeof metadata === "object"
      ? (metadata as Record<string, unknown>)
      : {};
  const dashboard =
    record.dashboard && typeof record.dashboard === "object"
      ? (record.dashboard as Record<string, unknown>)
      : {};
  const audience = record.dashboardAudience;
  return {
    title:
      typeof dashboard.title === "string" && dashboard.title.trim()
        ? dashboard.title.trim()
        : "Analytics",
    audience:
      audience === "private" || audience === "org" || audience === "public"
        ? audience
        : null,
  };
}

export async function assertAnalyticsSourcesFitAudience(
  documentId: unknown,
  audience: EmbedVisibility | (() => Promise<EmbedVisibility>),
): Promise<void> {
  if (typeof documentId !== "string") return;
  // guard:allow-unscoped — reads the Analytics sources of the collection whose sharing is changing, after that change's own access check.
  const { rows } = await getDbExec().execute({
    sql: "SELECT s.metadata_json FROM content_database_sources s JOIN content_databases d ON d.id = s.database_id WHERE s.source_type = 'analytics-panel' AND (d.document_id = $1 OR d.id IN (SELECT i.database_id FROM content_database_items i WHERE i.document_id = $2))",
    args: [documentId, documentId],
  });
  await assertSourceRowsFitAudience(rows, audience);
}

async function assertSourceRowsFitAudience(
  rows: readonly { metadata_json?: unknown }[],
  audience: EmbedVisibility | (() => Promise<EmbedVisibility>),
): Promise<void> {
  if (rows.length === 0) return;
  const visibility =
    typeof audience === "function" ? await audience() : audience;
  if (visibility === "private") return;
  const tooWide = rows
    .map((row) => storedDashboard(row.metadata_json))
    .filter(
      (dashboard) =>
        checkEmbedAudience({
          action: "widen",
          page: visibility,
          source: dashboard.audience,
          strict: true,
        }).verdict !== "ok",
    );
  if (tooWide.length === 0) return;
  const titles = [...new Set(tooWide.map((dashboard) => dashboard.title))];
  fail(
    `This collection keeps rows from ${titles.length === 1 ? `the ${titles[0]} dashboard` : `the ${titles.join(", ")} dashboards`}, which fewer people can open. A collection can't reach more people than its Analytics dashboards. Remove the Analytics source, or share the dashboard more widely in Analytics first.`,
    {
      errorCode: "analytics_source_wider_than_dashboard",
      statusCode: 409,
    },
  );
}

export async function collectionRowPagesAudience(
  documentId: string,
): Promise<EmbedVisibility> {
  const exec = getDbExec();
  // guard:allow-unscoped — reads the sharing of the row pages of a collection whose editor access the caller already passed.
  const { rows: pages } = await exec.execute({
    sql: "SELECT p.id, p.org_id, p.visibility FROM documents p JOIN content_database_items i ON i.document_id = p.id JOIN content_databases d ON d.id = i.database_id WHERE d.document_id = $1",
    args: [documentId],
  });
  let audience: EmbedVisibility = "private";
  const pageOrgs = new Map<string, string | null>();
  for (const page of pages) {
    if (page.visibility === "public") return "public";
    if (page.visibility === "org") audience = "org";
    pageOrgs.set(
      String(page.id),
      typeof page.org_id === "string" ? page.org_id : null,
    );
  }
  if (pageOrgs.size === 0) return audience;
  // guard:allow-unscoped — reads the shares of the same row pages, for the same check.
  const { rows: shares } = await exec.execute({
    sql: "SELECT s.resource_id, s.principal_type, s.principal_id FROM document_shares s JOIN content_database_items i ON i.document_id = s.resource_id JOIN content_databases d ON d.id = i.database_id WHERE d.document_id = $1",
    args: [documentId],
  });
  const sharesByOrg = new Map<
    string | null,
    Map<string, { principalType: string; principalId: string }>
  >();
  for (const share of shares) {
    const pageId = String(share.resource_id);
    if (!pageOrgs.has(pageId)) continue;
    const orgId = pageOrgs.get(pageId) ?? null;
    const principalType = String(share.principal_type);
    const principalId = String(share.principal_id);
    const orgShares = sharesByOrg.get(orgId) ?? new Map();
    orgShares.set(`${principalType}:${principalId}`, {
      principalType,
      principalId,
    });
    sharesByOrg.set(orgId, orgShares);
  }
  for (const [orgId, orgShares] of sharesByOrg) {
    audience = widerAudience(
      audience,
      await sharesAudience(orgId, [...orgShares.values()]),
    );
    if (audience === "public") return audience;
  }
  return audience;
}

const AUDIENCE_RANK: Record<EmbedVisibility, number> = {
  private: 0,
  org: 1,
  public: 2,
};

/** The wider of two audiences. */
export function widerAudience(
  a: EmbedVisibility,
  b: EmbedVisibility,
): EmbedVisibility {
  return AUDIENCE_RANK[a] >= AUDIENCE_RANK[b] ? a : b;
}

/**
 * Who a page's shares reach. A share with someone outside the organization,
 * with another organization, or with anyone who has the link reaches past
 * it, so it counts as public; one with a colleague or one of the
 * organization's groups counts as the organization. The organization is the
 * page's, or for a page outside one (a personal page) the caller's current
 * organization, the one its charts were captured from.
 */
export async function sharesAudience(
  pageOrgId: string | null | undefined,
  shares: readonly { principalType: string; principalId: string }[],
): Promise<EmbedVisibility> {
  if (shares.length === 0) return "private";
  const orgId = pageOrgId || getRequestOrgId();
  let audience: EmbedVisibility = "private";
  for (const { principalType, principalId } of shares) {
    // Core only shares with groups from the page's own organization.
    const inOrg =
      principalType === "group" ||
      (orgId
        ? principalType === "org"
          ? principalId === orgId
          : principalType === "user" && (await isOrgMember(orgId, principalId))
        : false);
    if (!inOrg) return "public";
    audience = "org";
  }
  return audience;
}

type SharingChangeResource =
  | { id?: unknown; content?: unknown; visibility?: unknown; orgId?: unknown }
  | null
  | undefined;

/**
 * The page's body as saved now. The row a sharing change loaded can be
 * older, and a table saved since would slip past it. Read through the
 * caller's transaction when there is one, as core's share writes are.
 */
async function savedBody(resource: SharingChangeResource): Promise<unknown> {
  if (typeof resource?.id !== "string") return resource?.content;
  // guard:allow-unscoped — reads the body of the page whose sharing is changing, after that change's own admin check.
  const { rows } = await getDbExec().execute({
    sql: "SELECT content FROM documents WHERE id = $1",
    args: [resource.id],
  });
  const row = rows[0];
  return row ? row.content : resource.content;
}

/** Who the page's shares reach now, read as `savedBody` reads. */
async function savedSharesAudience(
  resource: SharingChangeResource,
): Promise<EmbedVisibility> {
  if (typeof resource?.id !== "string") return "private";
  // guard:allow-unscoped � reads the shares of the page whose sharing is changing, after that change's own admin check.
  const { rows } = await getDbExec().execute({
    sql: "SELECT principal_type, principal_id FROM document_shares WHERE resource_id = $1",
    args: [resource.id],
  });
  return sharesAudience(
    typeof resource.orgId === "string" ? resource.orgId : null,
    rows.map((row) => ({
      principalType: String(row.principal_type),
      principalId: String(row.principal_id),
    })),
  );
}

/**
 * The page sharing hook's check, against the page's current body. A grant
 * is checked against who the page's shares reach once it is written: core
 * runs this hook again after the write, and undoes the grant if it fails.
 */
export async function assertAnalyticsTablesFitSharingChange({
  resource,
  change,
}: {
  resource: SharingChangeResource;
  change:
    | { kind: "visibility"; visibility: EmbedVisibility }
    | { kind: "grant" };
}): Promise<void> {
  if (change.kind === "visibility") {
    await assertAnalyticsTablesFitAudience(
      await savedBody(resource),
      change.visibility,
    );
    await assertAnalyticsSourcesFitAudience(resource?.id, change.visibility);
    return;
  }
  // Before the write the new share isn't saved yet, so a grant counts as at
  // least the organization; after it, the saved shares say who it reached.
  const grantAudience = async () =>
    widerAudience(
      resource?.visibility === "public" ? "public" : "org",
      await savedSharesAudience(resource),
    );
  await assertAnalyticsTablesFitAudience(
    await savedBody(resource),
    grantAudience,
  );
  await assertAnalyticsSourcesFitAudience(resource?.id, grantAudience);
}

function placeholders(count: number, from = 0): string {
  return Array.from(
    { length: count },
    (_, index) => `$${from + index + 1}`,
  ).join(", ");
}

export async function assertAnalyticsTablesFitSharingChanges({
  resources,
}: {
  resources: SharingChangeResource[];
  change: { kind: "grant" };
}): Promise<void> {
  const pages = new Map<string, NonNullable<SharingChangeResource>>();
  for (const resource of resources) {
    if (typeof resource?.id === "string") pages.set(resource.id, resource);
  }
  if (pages.size === 0) return;
  const ids = [...pages.keys()];
  const exec = getDbExec();
  // guard:allow-unscoped — reads which of the pages whose sharing is changing hold a chart, after that change's own admin checks.
  // raw-sql-ok: the only interpolations are numbered placeholders counted from the ids, each of which is a bound argument.
  const { rows: charted } = await exec.execute({
    sql: `SELECT id, content FROM documents WHERE id IN (${placeholders(ids.length)}) AND position($${ids.length + 1} in content) > 0`,
    args: [...ids, `<${ANALYTICS_CHART_TAG}`],
  });
  // guard:allow-unscoped — reads the Analytics sources of the same pages, for the same check.
  // raw-sql-ok: the only interpolations are numbered placeholders counted from the ids, each of which is a bound argument.
  const { rows: sourced } = await exec.execute({
    sql: `SELECT d.document_id AS page_id, s.metadata_json FROM content_database_sources s JOIN content_databases d ON d.id = s.database_id WHERE s.source_type = 'analytics-panel' AND d.document_id IN (${placeholders(ids.length)}) UNION ALL SELECT i.document_id AS page_id, s.metadata_json FROM content_database_sources s JOIN content_databases d ON d.id = s.database_id JOIN content_database_items i ON i.database_id = d.id WHERE s.source_type = 'analytics-panel' AND i.document_id IN (${placeholders(ids.length, ids.length)})`,
    args: [...ids, ...ids],
  });
  if (charted.length === 0 && sourced.length === 0) return;
  const bodies = new Map(charted.map((row) => [String(row.id), row.content]));
  const sources = new Map<string, { metadata_json?: unknown }[]>();
  for (const row of sourced) {
    const id = String(row.page_id);
    sources.set(id, [...(sources.get(id) ?? []), row]);
  }
  const weighed = [...pages].filter(
    ([id]) => bodies.has(id) || sources.has(id),
  );
  // guard:allow-unscoped — reads the shares of the pages being weighed, for the same check.
  // raw-sql-ok: the only interpolations are numbered placeholders counted from the ids, each of which is a bound argument.
  const { rows: shareRows } = await exec.execute({
    sql: `SELECT resource_id, principal_type, principal_id FROM document_shares WHERE resource_id IN (${placeholders(weighed.length)})`,
    args: weighed.map(([id]) => id),
  });
  const sharesOf = new Map<
    string,
    { principalType: string; principalId: string }[]
  >();
  for (const row of shareRows) {
    const id = String(row.resource_id);
    sharesOf.set(id, [
      ...(sharesOf.get(id) ?? []),
      {
        principalType: String(row.principal_type),
        principalId: String(row.principal_id),
      },
    ]);
  }
  const audiences = new Map<string, Promise<EmbedVisibility>>();
  for (const [id, page] of weighed) {
    const orgId = typeof page.orgId === "string" ? page.orgId : null;
    const shares = sharesOf.get(id) ?? [];
    const floor: EmbedVisibility =
      page.visibility === "public" ? "public" : "org";
    const key = JSON.stringify([
      floor,
      orgId,
      shares
        .map((share) => `${share.principalType}:${share.principalId}`)
        .sort(),
    ]);
    const audience = () => {
      let reached = audiences.get(key);
      if (!reached) {
        reached = sharesAudience(orgId, shares).then((byShares) =>
          widerAudience(floor, byShares),
        );
        audiences.set(key, reached);
      }
      return reached;
    };
    await assertAnalyticsTablesFitAudience(bodies.get(id), audience);
    const sourceRows = sources.get(id);
    if (sourceRows) await assertSourceRowsFitAudience(sourceRows, audience);
  }
}
