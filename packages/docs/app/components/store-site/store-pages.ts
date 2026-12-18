import enUS from "../../i18n/en-US";
import { routeLocaleFromPathname, sitePathForLocale } from "../docs-locale";
import { alternativesForApp } from "./store-alternatives-data";
import { type App, apps, isLinuxOnly, storeApps } from "./store-content";
import { listingCopy } from "./store-listing-copy";
import { hasModDetail, isModIndexable, modDetail } from "./store-mod-details";
import { modName, modSummary } from "./store-mods-copy";
import { mods, modsForApp, type Mod } from "./store-mods-data";
import type { useStorePath } from "./store-site-flag";

export function modsHubPage(
  messages: Pick<typeof enUS, "guides" | "store"> = enUS,
) {
  return {
    path: "/apps/mods/",
    title: messages.guides.mods + " · Agent-Native",
    description: messages.store.installBody,
  };
}
export const modsHub = modsHubPage();

export function publicMod(id: string | undefined | null) {
  const mod = mods.find((entry) => entry.id === id);
  return mod && hasModDetail(mod) && storeApps.some((app) => app.id === mod.app)
    ? mod
    : undefined;
}

export function storeModPath(mod: Mod) {
  return modsHub.path + mod.id + "/";
}

export function storeModPage(mod: Mod, copy = enUS.store) {
  const app = storeApps.find((entry) => entry.id === mod.app);
  const detail = modDetail(mod);
  if (!app || !detail)
    throw new Error("Missing Store mod detail for " + mod.id);
  const name = modName(mod.id);
  const host = detail.alternative
    ? copy.modDetail.alternative
        .replace("{{app}}", app.name)
        .replace("{{product}}", detail.alternative)
    : app.name;
  const title = name + " · " + host + " · Agent-Native";
  const summaries: Partial<Record<Mod["id"], string>> = copy.modSummaries;
  const summary = summaries[mod.id] ?? modSummary(mod.id);
  const description = summary + " " + host;
  return { path: storeModPath(mod), title, description, name, app, detail };
}

export function modComparison(mod: Mod) {
  const product = modDetail(mod)?.alternative;
  return product
    ? alternativesForApp(mod.app).find((guide) => guide.name === product)
    : undefined;
}

function comparisonLink(guide: { name: string; path: string }) {
  return (
    "[" +
    enUS.alternatives.title.replace("{{product}}", guide.name) +
    "](" +
    guide.path +
    ")"
  );
}

function modMarkdown(
  mod: Mod,
  { title, app, detail }: ReturnType<typeof storeModPage>,
) {
  const guide = modComparison(mod);
  return [
    "# " + title,
    "",
    modSummary(mod.id),
    "",
    detail.workflow,
    "",
    enUS.store.modDetail.customize,
    "",
    `![${enUS.store.modImages[detail.key].after}](${detail.screenshot})`,
    "",
    `[${app.name}](${storeAppPage(app).path}) · [${enUS.store.seeAllMods}](${modsHub.path})`,
    ...(guide ? ["", comparisonLink(guide)] : []),
    "",
  ].join("\n");
}

export function modHref(path: ReturnType<typeof useStorePath>, mod: Mod) {
  return publicMod(mod.id)
    ? path(storeModPath(mod))
    : path("/apps", "?tab=mods&mod=" + mod.id);
}

// Keep the Store selection for mods without a standalone page.
export function storeSharePath(url: URL) {
  const params = url.searchParams;
  if (params.get("tab") !== "mods") return;
  if (params.has("mod")) {
    const selected = publicMod(params.get("mod"));
    if (selected)
      return sitePathForLocale(
        storeModPath(selected),
        routeLocaleFromPathname(url.pathname),
      );
    return;
  }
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
  function modBullet(mod: Mod) {
    const name = modName(mod.id);
    const label = isModIndexable(mod)
      ? `[${name}](${storeModPath(mod)})`
      : name;
    return "- " + label + " · " + modSummary(mod.id);
  }
  const detailPages = mods
    .filter((mod) => publicMod(mod.id) && isModIndexable(mod))
    .map((mod) => {
      const page = storeModPage(mod);
      return {
        path: page.path,
        title: page.title,
        description: page.description,
        markdown: modMarkdown(mod, page),
      };
    });
  const pages = storeApps.map((app) => {
    const related = modsForApp(app.id).filter(isModIndexable);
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
        ...(related.length
          ? ["## " + enUS.guides.mods, "", ...related.map(modBullet), ""]
          : []),
        ...alternativesForApp(app.id).map(
          (guide) => "- " + comparisonLink(guide),
        ),
        ...(app.source ? [`- [${enUS.store.source}](${app.source})`] : []),
        `- [${isLinuxOnly(app.id) ? enUS.downloadPage.platforms.linux.primary : enUS.store.download}](/download/)`,
        `- [${enUS.store.all}](/apps/)`,
        "",
      ].join("\n"),
    };
  });
  return [
    ...pages,
    ...detailPages,
    {
      ...modsHub,
      markdown: [
        "# " + enUS.guides.mods,
        "",
        modsHub.description,
        "",
        ...apps.flatMap((app) => {
          const list = modsForApp(app.id);
          if (!list.length) return [];
          return [
            "## [" + app.name + "](" + storeAppPage(app).path + ")",
            "",
            ...list.map(modBullet),
            "",
          ];
        }),
      ].join("\n"),
    },
  ];
}
