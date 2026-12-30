import { alternativesGuide, inPageOrder, type PageOrders } from "./guides";
import { guideData } from "./guides/comparisons";
import { groups } from "./guides/groups";
import type { OutsideApp } from "./guides/types";
import {
  appScreenshots,
  storeApps,
  type App,
  type appGroups,
  type Screenshot,
} from "./store-content";
import { listingCopy } from "./store-listing-copy";

export const alternativesPath = "/apps/alternatives/";

type ListedId = (typeof appGroups)[number]["ids"][number];

// Include adjacent workflows only when the guide explains the narrower fit.
const additionalMatches: Partial<Record<ListedId, string[]>> = {
  excalidraw: ["tldraw"],
  zed: ["Visual Studio Code"],
  mail: ["Gmail"],
  compositor: ["Pixelmator Pro"],
  stackedit: ["Notion"],
  mermaid: ["Miro"],
  filmcraft: ["Premiere Pro", "CapCut"],
  photocraft: ["Pixelmator Pro"],
  lightcraft: ["Pixelmator Pro"],
  dbeaver: ["DataGrip"],
  drawdb: ["Lucidchart"],
  graphviz: ["Lucidchart"],
  wordcraft: ["Google Docs"],
  univer: ["Microsoft Excel"],
  openslide: ["Microsoft PowerPoint"],
};

const slugs: Record<string, string> = {
  "Visual Studio Code": "vs-code",
  "Pixelmator Pro": "pixelmator",
};

export type Comparison = {
  name: string;
  slug: string;
  path: string;
  /** Store apps on the page. Empty when every alternative is outside the Store. */
  apps: App[];
  cover: App | OutsideApp;
  shot: Screenshot;
};

function pageApps(slug: string) {
  const page = guideData(slug) && alternativesGuide(slug);
  if (!page) return;
  const outside = page.outside?.map(({ id }) => id) ?? [];
  return Object.keys(page.apps)
    .filter((id) => !outside.includes(id))
    .map((id) => {
      const app = storeApps.find((entry) => entry.id === id);
      if (!app) throw new Error("Unknown app on the " + slug + " page: " + id);
      return app;
    });
}

function buildComparisons() {
  const byProduct = new Map<string, { name: string; apps: App[] }>();
  function add(name: string, app: App) {
    const slug =
      slugs[name] ??
      name
        .replace(/^(Adobe|Microsoft) /, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
    if (comparesStoreEdition(slug, app.id)) return;
    const guide = byProduct.get(slug);
    if (!guide) {
      byProduct.set(slug, { name, apps: [app] });
      return;
    }
    if (guide.name !== name)
      throw new Error("Ambiguous comparison slug: " + slug);
    if (!guide.apps.includes(app)) guide.apps.push(app);
  }
  for (const app of storeApps) {
    const listing = listingCopy(app.id);
    if (!listing) throw new Error("Missing Store listing for " + app.id);
    if (listing.alternative) add(listing.alternative, app);
  }
  for (const [id, names] of Object.entries(additionalMatches)) {
    const app = storeApps.find((entry) => entry.id === id);
    if (!app) throw new Error("Unlisted alternative: " + id);
    for (const name of names) add(name, app);
  }
  const recommended: Record<string, string> = {
    figma: "figcraft",
    outlook: "mailcraft",
  };
  // These guides list this app's mods and picture first.
  const covers: Record<string, string> = {
    cursor: "zed",
    pitch: "openslide",
    "vs-code": "zed",
  };
  const guides = Array.from(byProduct, ([slug, listed]): Comparison => {
    const { name } = listed;
    const chosen = pageApps(slug);
    const apps = chosen ?? listed.apps;
    if (!apps.length && !alternativesGuide(slug)?.outside?.length)
      throw new Error("No alternatives on the " + slug + " page");
    const candidates = apps.length ? apps : listed.apps;
    const cover =
      apps.find((app) => app.id === (chosen ? covers : recommended)[slug]) ??
      candidates.find((app) => appScreenshots(app).length > 0);
    const shot = cover && appScreenshots(cover)[0];
    if (!cover || !shot)
      throw new Error("Missing comparison artwork for " + name);
    return {
      name,
      slug,
      path: alternativesPath + slug + "/",
      shot,
      cover,
      apps: apps.length ? [cover, ...apps.filter((app) => app !== cover)] : [],
    };
  });
  for (const group of groups) {
    for (const { slug, name } of group.originals) {
      if (byProduct.has(slug)) continue;
      const page = alternativesGuide(slug);
      const cover = page?.outside?.[0];
      if (!cover || !guideData(slug)) continue;
      const slide = page.apps[cover.id]?.slides?.[0];
      if (!slide?.width || !slide.height)
        throw new Error("Missing comparison artwork for " + name);
      guides.push({
        slug,
        name,
        path: alternativesPath + slug + "/",
        cover,
        apps: [],
        shot: { src: slide.src, width: slide.width, height: slide.height },
      });
    }
  }
  const featured = ["figma", "photoshop"];
  const rank = ({ slug }: Comparison) => {
    const index = featured.indexOf(slug);
    return index < 0 ? featured.length : index;
  };
  return guides.sort((a, b) => rank(a) - rank(b));
}

export const alternatives = buildComparisons();

export function guideApps(guide: Comparison, locale: string) {
  return guide.apps.length ||
    locale === "en-US" ||
    "href" in guide.cover ||
    alternativesGuide(guide.slug)?.outside?.length
    ? guide.apps
    : [guide.cover];
}

/** A page’s Store apps, in the page’s order. */
export function orderedApps(
  guide: Comparison,
  locale: string,
  orders: PageOrders,
) {
  return inPageOrder(guide.slug, guideApps(guide, locale), orders);
}

/** The names under a guide's title. */
export function guideAppNames(
  guide: Comparison,
  locale: string,
  orders: PageOrders,
) {
  const outside =
    locale === "en-US" || "href" in guide.cover || !guide.apps.length
      ? (alternativesGuide(guide.slug)?.outside ?? [])
      : [];
  return inPageOrder(
    guide.slug,
    [...guideApps(guide, locale), ...outside],
    orders,
  )
    .map((app) => app.name)
    .join(", ");
}

export function storeEdition(outside: OutsideApp) {
  return storeApps.find(
    (app) =>
      app.id === outside.id &&
      (app.source === outside.href || app.url === outside.href),
  );
}

/** Include Store editions shown under a publisher name, without adding another grade row. */
export function comparisonHosts(
  slug: string,
  listed: App[],
  orders: PageOrders,
) {
  const guide = alternativesGuide(slug);
  const hosts = new Map(listed.map((app) => [app.id, app]));
  for (const entry of guide?.outside ?? []) {
    const app = storeEdition(entry);
    if (app) hosts.set(app.id, app);
  }
  for (const id of guide?.modHosts ?? []) {
    const app = storeApps.find((item) => item.id === id);
    if (app) hosts.set(app.id, app);
  }
  return inPageOrder(slug, [...hosts.values()], orders);
}

function comparesStoreEdition(slug: string, id: string) {
  const outside = alternativesGuide(slug)?.outside?.find(
    (entry) => entry.id === id,
  );
  return outside && storeEdition(outside);
}

export function alternativesForApp(id: string, locale: string) {
  return alternatives.filter(
    (guide) =>
      guideApps(guide, locale).some((app) => app.id === id) ||
      comparesStoreEdition(guide.slug, id),
  );
}

/** Product names that find an app in search, whether or not a guide lists it. */
export function alternativeNames(id: string) {
  return alternatives
    .filter(
      ({ apps, cover, slug }) =>
        [cover, ...apps].some((app) => app.id === id) ||
        comparesStoreEdition(slug, id),
    )
    .map(({ name }) => name);
}
