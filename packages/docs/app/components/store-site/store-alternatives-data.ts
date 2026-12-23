import { alternativesGuide } from "./guides";
import { guideData } from "./guides/comparisons";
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
  "Substance Painter": "substance-3d-painter",
  "Substance Designer": "substance-3d-designer",
};

export type Comparison = {
  name: string;
  slug: string;
  path: string;
  apps: [App, ...App[]];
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
  const guides = Array.from(byProduct, ([slug, listed]): Comparison => {
    const { name } = listed;
    const chosen = pageApps(slug);
    const apps = chosen ?? listed.apps;
    const primary =
      (chosen ? undefined : apps.find((app) => app.id === recommended[slug])) ??
      apps.find((app) => appScreenshots(app).length > 0);
    const shot = primary && appScreenshots(primary)[0];
    if (!primary || !shot)
      throw new Error("Missing comparison artwork for " + name);
    return {
      name,
      slug,
      path: alternativesPath + slug + "/",
      shot,
      apps: [primary, ...apps.filter((app) => app !== primary)],
    };
  });
  const featured = ["figma", "photoshop"];
  const rank = ({ slug }: Comparison) => {
    const index = featured.indexOf(slug);
    return index < 0 ? featured.length : index;
  };
  return guides.sort((a, b) => rank(a) - rank(b));
}

export const alternatives = buildComparisons();

export function alternativesForApp(id: string) {
  return alternatives.filter(({ apps }) => apps.some((app) => app.id === id));
}
