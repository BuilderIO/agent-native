import enUS from "../../i18n/en-US";
import { routeLocaleFromPathname, sitePathForLocale } from "../docs-locale";
import { type App, storeApps } from "./store-content";
import { listingCopy } from "./store-listing-copy";
import { modName, modSummary } from "./store-mods-copy";
import { modsForApp } from "./store-mods-data";

export const modsHub = {
  path: "/apps/mods/",
  title: enUS.guides.mods + " · Agent-Native",
  description: enUS.store.installBody,
};

// Old Desktop shares still select individual mods in the Store browser.
export function storeSharePath(url: URL) {
  const params = url.searchParams;
  if (params.get("tab") !== "mods" || params.has("mod")) return;
  const hub = sitePathForLocale(
    modsHub.path,
    routeLocaleFromPathname(url.pathname),
  );
  const filters = new URLSearchParams();
  for (const key of ["app", "q"]) {
    const value = params.get(key);
    if (value !== null) filters.set(key, value);
  }
  return filters.size ? hub + "?" + filters : hub;
}

export function storeAppPage(app: App, copy = enUS.store) {
  const description = copy.summaries[app.id as keyof typeof copy.summaries];
  return {
    path: sitePathForLocale("/apps/store/" + app.id),
    title: app.name.startsWith("Agent-Native ")
      ? app.name
      : app.name + " · Agent-Native",
    description,
    listed: storeApps.some((entry) => entry.id === app.id),
  };
}

// The router loads the active Vite mode's environment before prerendering.
export function buildStorePages(storeFlag: string | undefined) {
  if (storeFlag === "false") return [];
  const pages = storeApps.map((app) => {
    const listing = listingCopy(app.id);
    const { path, title, description } = storeAppPage(app);
    return {
      path,
      title,
      description,
      markdown: [
        `# ${app.name}`,
        "",
        description,
        "",
        ...(listing
          ? [
              listing.overview,
              "",
              ...listing.features.map((feature) => "- " + feature),
              "",
            ]
          : []),
        ...(app.source ? [`- [${enUS.store.source}](${app.source})`] : []),
        `- [${enUS.store.download}](/download/)`,
        `- [${enUS.store.all}](/apps/)`,
        "",
      ].join("\n"),
    };
  });
  return [
    ...pages,
    {
      ...modsHub,
      markdown: [
        "# " + enUS.guides.mods,
        "",
        modsHub.description,
        "",
        ...storeApps.flatMap((app) => {
          const list = modsForApp(app.id);
          if (!list.length) return [];
          return [
            "## [" + app.name + "](" + storeAppPage(app).path + ")",
            "",
            ...list.map(
              (mod) => "- " + modName(mod.id) + " · " + modSummary(mod.id),
            ),
            "",
          ];
        }),
      ].join("\n"),
    },
  ];
}
