import {
  appScreenshots,
  storeApps,
  type App,
  type appGroups,
} from "./store-content";
import { listingCopy } from "./store-listing-copy";

export const alternativesPath = "/apps/alternatives/";

type ListedId = (typeof appGroups)[number]["ids"][number];

// Include adjacent workflows only when the guide explains the narrower fit.
const additionalMatches: Partial<Record<ListedId, string[]>> = {
  mail: ["Gmail"],
  mailspring: ["Microsoft Outlook"],
  stackedit: ["Notion"],
  mermaid: ["Miro"],
  filmcraft: ["Premiere Pro", "CapCut"],
  opencut: ["Premiere Pro"],
  photocraft: ["Pixelmator Pro"],
  lightcraft: ["Pixelmator Pro"],
  dbeaver: ["DataGrip"],
  drawdb: ["Lucidchart"],
  graphviz: ["Lucidchart"],
  wordcraft: ["Google Docs"],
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
  apps: App[];
};

function buildComparisons() {
  const byProduct = new Map<string, Comparison>();
  function add(name: string, app: App) {
    const slug =
      slugs[name] ??
      name
        .replace(/^(Adobe|Microsoft) /, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-");
    const guide: Comparison = byProduct.get(slug) ?? {
      name,
      slug,
      path: alternativesPath + slug + "/",
      apps: [],
    };
    if (guide.name !== name)
      throw new Error("Ambiguous comparison slug: " + slug);
    if (!guide.apps.includes(app)) guide.apps.push(app);
    byProduct.set(slug, guide);
  }
  for (const app of storeApps) {
    const listing = listingCopy(app.id);
    if (!listing) throw new Error("Missing Store listing for " + app.id);
    add(listing.alternative, app);
  }
  for (const [id, names] of Object.entries(additionalMatches)) {
    const app = storeApps.find((entry) => entry.id === id);
    if (!app) throw new Error("Unlisted alternative: " + id);
    for (const name of names) add(name, app);
  }
  // The first app supplies both the screenshot and the desktop CTA.
  for (const guide of byProduct.values()) {
    const index = guide.apps.findIndex((app) => appScreenshots(app).length > 0);
    if (index < 0)
      throw new Error("Missing comparison artwork for " + guide.name);
    if (index > 0) guide.apps.unshift(...guide.apps.splice(index, 1));
  }
  const featured = ["figma", "photoshop"];
  const rank = ({ slug }: Comparison) => {
    const index = featured.indexOf(slug);
    return index < 0 ? featured.length : index;
  };
  return Array.from(byProduct.values()).sort((a, b) => rank(a) - rank(b));
}

export const alternatives = buildComparisons();

export function alternativesForApp(id: string) {
  return alternatives.filter(({ apps }) => apps.some((app) => app.id === id));
}
