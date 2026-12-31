import { communityApps } from "../../app/components/community-apps";
import { alternatives } from "../../app/components/store-site/store-alternatives-data";
import { appDescriptions } from "../../app/components/store-site/store-app-descriptions";
import { storeApps } from "../../app/components/store-site/store-content";
import { stripHighlights } from "../../app/components/store-site/store-highlights";
import {
  hostApp,
  installCommand,
} from "../../app/components/store-site/store-mod-hosts";
import { publicMods } from "../../app/components/store-site/store-mods-data";
import {
  modName,
  modSummary,
} from "../../app/components/store-site/store-mods-text";
import ranking from "../../scripts/store-evidence/ranking.json";
import { DISCOVERY_SITE_URL } from "./discovery";

export type CatalogKind = "app" | "mod" | "benchmark";
export type CatalogSort = "relevance" | "updated" | "name";

export interface CatalogItemSummary {
  id: string;
  kind: CatalogKind;
  name: string;
  summary: string;
  tags: string[];
  url: string;
  repoUrl: string | null;
  updatedAt: string | null;
  highlights: Record<string, string | string[] | number | boolean>;
}

export interface CatalogItemDetail extends CatalogItemSummary {
  details: Record<string, unknown>;
}

export interface SearchCatalogParams {
  query: string;
  kind?: CatalogKind[];
  tags?: string[];
  sort?: CatalogSort;
  limit?: number;
  cursor?: string;
}

export interface SearchCatalogResult {
  items: CatalogItemSummary[];
  total: number;
  nextCursor: string | null;
}

const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

let cachedItems: CatalogItemDetail[] | null = null;

function normalizeText(value: string): string {
  return value
    .replace(/\*\*/g, "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[-_\s]+/g, " ")
    .trim();
}

function uniqueTags(values: Array<string | undefined | null>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of values) {
    if (!raw) continue;
    const tag = raw.trim().toLowerCase();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    out.push(tag);
  }
  return out;
}

function buildAppItems(): CatalogItemDetail[] {
  const storeItems: CatalogItemDetail[] = storeApps.map((app) => {
    const paragraphs = appDescriptions[app.id] ?? [];
    const summary =
      paragraphs.length > 0
        ? stripHighlights(paragraphs[0])
        : `${app.name} open-source ${app.category.toLowerCase()} app in the Agent-Native Store.`;
    const tags = uniqueTags([
      "app",
      "store",
      app.category,
      ...(app.aliases ?? []),
    ]);
    return {
      id: app.id,
      kind: "app",
      name: app.name,
      summary,
      tags,
      url: `${DISCOVERY_SITE_URL}/apps/store/${app.id}/`,
      repoUrl: app.source || null,
      updatedAt: null,
      highlights: {
        category: app.category,
        ...(app.version ? { version: app.version } : {}),
        ...(app.browserApp ? { browserApp: true } : {}),
      },
      details: {
        category: app.category,
        version: app.version ?? null,
        aliases: app.aliases ?? [],
        homepageUrl: app.url || null,
        publisherDownload: app.publisherDownload ?? null,
        descriptionParagraphs: paragraphs.map(stripHighlights),
      },
    };
  });

  const existingIds = new Set(storeItems.map((item) => item.id));
  const communityItems: CatalogItemDetail[] = communityApps
    .filter((app) => !existingIds.has(app.slug))
    .map((app) => ({
      id: app.slug,
      kind: "app",
      name: app.name,
      summary: app.description,
      tags: uniqueTags(["app", "community", app.status]),
      url: `${DISCOVERY_SITE_URL}/apps/community/${app.slug}/`,
      repoUrl: app.repositoryUrl ?? app.sourceUrl ?? null,
      updatedAt: null,
      highlights: {
        source: "community",
        ...(app.demoUrl ? { demoUrl: app.demoUrl } : {}),
      },
      details: {
        demoUrl: app.demoUrl ?? null,
        repositoryUrl: app.repositoryUrl ?? null,
        sourceUrl: app.sourceUrl ?? null,
        status: app.status ?? null,
      },
    }));

  return [...storeItems, ...communityItems];
}

function buildModItems(): CatalogItemDetail[] {
  return publicMods.map((mod) => {
    const host = hostApp(mod.app);
    const name = stripHighlights(modName(mod.id));
    const summary =
      stripHighlights(modSummary(mod.id)) ||
      `Mod for ${host?.name ?? mod.app}.`;
    const cli = installCommand(mod);
    const tags = uniqueTags([
      "mod",
      mod.app,
      host?.name,
      ...(host?.aliases ?? []),
    ]);
    return {
      id: mod.id,
      kind: "mod",
      name,
      summary,
      tags,
      url: `${DISCOVERY_SITE_URL}/apps/mods/${mod.id}/`,
      repoUrl: `https://github.com/BuilderIO/agent-native/tree/main/mods/${mod.app}/${mod.id}`,
      updatedAt: null,
      highlights: {
        targetApp: host?.name ?? mod.app,
        targetAppId: mod.app,
        ...(cli ? { installCommand: cli } : {}),
      },
      details: {
        targetApp: host?.name ?? mod.app,
        targetAppId: mod.app,
        installCommand: cli ?? null,
        targetAppUrl: `${DISCOVERY_SITE_URL}/apps/store/${mod.app}/`,
      },
    };
  });
}

function buildBenchmarkItems(): CatalogItemDetail[] {
  const comparedWith = ranking.comparedWith as Record<string, string>;
  const openSourceRepos = ranking.openSource as Record<string, string>;

  const comparisonItems: CatalogItemDetail[] = alternatives.map((guide) => {
    const appNames = guide.apps.map((app) => app.name);
    const appIds = guide.apps.map((app) => app.id);
    const summary =
      appNames.length > 0
        ? `Open-source benchmark and alternatives comparison for ${guide.name}, evaluating ${appNames.join(", ")}.`
        : `Open-source benchmark and alternatives comparison for ${guide.name}.`;
    const tags = uniqueTags([
      "benchmark",
      "alternatives",
      guide.slug,
      ...appIds,
    ]);

    return {
      id: guide.slug,
      kind: "benchmark",
      name: `${guide.name} Alternatives Benchmark`,
      summary,
      tags,
      url: `${DISCOVERY_SITE_URL}${guide.path}`,
      repoUrl:
        "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence",
      updatedAt: null,
      highlights: {
        targetProduct: guide.name,
        evaluatedCount: guide.apps.length,
        evaluatedApps: appNames,
      },
      details: {
        targetProduct: guide.name,
        methodologyUrl: `${DISCOVERY_SITE_URL}/oss-benchmarks/methodology/`,
        reportUrl: `${DISCOVERY_SITE_URL}/oss-benchmarks/`,
        evaluatedApps: guide.apps.map((app) => ({
          id: app.id,
          name: app.name,
          category: app.category,
          source: app.source || openSourceRepos[app.id] || null,
          comparedWith: comparedWith[app.id] ?? guide.slug,
        })),
      },
    };
  });

  const indexItem: CatalogItemDetail = {
    id: "oss-benchmarks",
    kind: "benchmark",
    name: "Open-Source Software Benchmarks Report",
    summary:
      "Cross-category rankings, task timings, file fidelity checks, and grading methodology for open-source alternatives.",
    tags: ["benchmark", "report", "methodology", "oss"],
    url: `${DISCOVERY_SITE_URL}/oss-benchmarks/`,
    repoUrl:
      "https://github.com/BuilderIO/agent-native/tree/main/packages/docs/scripts/store-evidence",
    updatedAt: null,
    highlights: {
      categoriesCount: alternatives.length,
      methodologyUrl: `${DISCOVERY_SITE_URL}/oss-benchmarks/methodology/`,
    },
    details: {
      methodologyUrl: `${DISCOVERY_SITE_URL}/oss-benchmarks/methodology/`,
      categories: alternatives.map((guide) => ({
        slug: guide.slug,
        name: guide.name,
        url: `${DISCOVERY_SITE_URL}${guide.path}`,
      })),
    },
  };

  return [indexItem, ...comparisonItems];
}

export function loadCatalogItems(): CatalogItemDetail[] {
  if (cachedItems) return cachedItems;
  cachedItems = [
    ...buildAppItems(),
    ...buildModItems(),
    ...buildBenchmarkItems(),
  ];
  return cachedItems;
}

export function decodeCursor(cursor: string | undefined): number {
  if (cursor === undefined || cursor === "") return 0;
  let decoded: string;
  try {
    decoded = Buffer.from(cursor, "base64url").toString("utf8");
  } catch {
    throw new RangeError("Invalid pagination cursor.");
  }
  const match = /^offset:(\d+)$/.exec(decoded);
  if (!match) {
    throw new RangeError("Invalid pagination cursor.");
  }
  const offset = Number.parseInt(match[1], 10);
  if (!Number.isSafeInteger(offset) || offset < 0) {
    throw new RangeError("Invalid pagination cursor.");
  }
  return offset;
}

export function encodeCursor(offset: number): string {
  return Buffer.from(`offset:${offset}`, "utf8").toString("base64url");
}

function scoreItem(item: CatalogItemDetail, normalizedQuery: string): number {
  if (!normalizedQuery) return 1;
  const tokens = normalizedQuery.split(" ").filter(Boolean);
  const idNorm = normalizeText(item.id);
  const nameNorm = normalizeText(item.name);
  const summaryNorm = normalizeText(item.summary);
  const tagsNorm = normalizeText(item.tags.join(" "));
  const haystack = `${idNorm} ${nameNorm} ${tagsNorm} ${summaryNorm}`;

  if (!tokens.every((token) => haystack.includes(token))) {
    return 0;
  }

  let score = 10;
  if (idNorm === normalizedQuery || nameNorm === normalizedQuery) score += 100;
  else if (
    nameNorm.startsWith(normalizedQuery) ||
    idNorm.startsWith(normalizedQuery)
  )
    score += 50;
  else if (nameNorm.includes(normalizedQuery)) score += 30;
  if (tagsNorm.includes(normalizedQuery)) score += 20;
  return score;
}

function toSummary(item: CatalogItemDetail): CatalogItemSummary {
  const { details: _details, ...summary } = item;
  return summary;
}

export function searchCatalog(
  params: SearchCatalogParams,
): SearchCatalogResult {
  const offset = decodeCursor(params.cursor);
  const limit = Math.min(MAX_LIMIT, Math.max(1, params.limit ?? DEFAULT_LIMIT));
  const kindSet = params.kind?.length ? new Set(params.kind) : null;
  const requiredTags = (params.tags ?? [])
    .map((tag) => tag.trim().toLowerCase())
    .filter(Boolean);
  const normalizedQuery = normalizeText(params.query);
  const sort: CatalogSort = params.sort ?? "relevance";

  const scored: Array<{ item: CatalogItemDetail; score: number }> = [];
  for (const item of loadCatalogItems()) {
    if (kindSet && !kindSet.has(item.kind)) continue;
    if (
      requiredTags.length > 0 &&
      !requiredTags.every((tag) => item.tags.includes(tag))
    ) {
      continue;
    }
    const score = scoreItem(item, normalizedQuery);
    if (score <= 0) continue;
    scored.push({ item, score });
  }

  scored.sort((a, b) => {
    if (sort === "name") {
      return a.item.name.localeCompare(b.item.name);
    }
    if (sort === "updated") {
      const aTime = a.item.updatedAt ?? "";
      const bTime = b.item.updatedAt ?? "";
      if (aTime !== bTime) return bTime.localeCompare(aTime);
      return a.item.name.localeCompare(b.item.name);
    }
    if (b.score !== a.score) return b.score - a.score;
    return a.item.name.localeCompare(b.item.name);
  });

  const page = scored
    .slice(offset, offset + limit)
    .map(({ item }) => toSummary(item));
  const nextOffset = offset + page.length;
  return {
    items: page,
    total: scored.length,
    nextCursor: nextOffset < scored.length ? encodeCursor(nextOffset) : null,
  };
}

export function getCatalogItem(
  kind: CatalogKind,
  id: string,
): CatalogItemDetail | undefined {
  const normalized = id.trim().toLowerCase();
  return loadCatalogItems().find(
    (item) => item.kind === kind && item.id.toLowerCase() === normalized,
  );
}

export function resourceUriForCatalogItem(
  kind: CatalogKind,
  id: string,
): string {
  const plural =
    kind === "app" ? "apps" : kind === "mod" ? "mods" : "benchmarks";
  return `agent-native://${plural}/${id}`;
}

export function parseCatalogResourceUri(
  uri: string,
): { kind: CatalogKind; id: string } | undefined {
  const match = /^agent-native:\/\/(apps|mods|benchmarks)\/([^/?#]+)$/.exec(
    uri.trim(),
  );
  if (!match) return undefined;
  const kind: CatalogKind =
    match[1] === "apps" ? "app" : match[1] === "mods" ? "mod" : "benchmark";
  return { kind, id: decodeURIComponent(match[2]) };
}
