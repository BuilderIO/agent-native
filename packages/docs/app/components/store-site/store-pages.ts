import enUS from "../../i18n/en-US";
import {
  routeLocaleFromPathname,
  sitePathForLocale,
  type DocsLocale,
} from "../docs-locale";
import { alternativesForApp } from "./store-alternatives-data";
import {
  type App,
  apps,
  appGroups,
  appsInGroup,
  isLinuxOnly,
  storeApps,
} from "./store-content";
import { storeDownloadHash } from "./store-destination";
import { listingCopy, listingText, modHostText } from "./store-listing-copy";
import {
  hasPublicModPage,
  isModIndexable,
  modDetail,
} from "./store-mod-details";
import { modName, modSummary } from "./store-mods-copy";
import { mods, modsForApp, type Mod } from "./store-mods-data";
import type { useStorePath } from "./store-site-flag";

export function modsHubPage(
  messages: Pick<typeof enUS, "guides" | "store"> = enUS,
) {
  return {
    path: "/apps/mods/",
    title: messages.guides.mods + " · Agent-Native",
    description: messages.store.modsDescription,
  };
}
export const modsHub = modsHubPage();

export function publicMod(id: string | undefined | null) {
  const mod = mods.find((entry) => entry.id === id);
  return mod && hasPublicModPage(mod) ? mod : undefined;
}

export function storeModPath(mod: Mod) {
  return modsHub.path + mod.id + "/";
}

export function storeModPage(mod: Mod, copy = enUS.store) {
  const app = storeApps.find((entry) => entry.id === mod.app);
  const detail = modDetail(mod, copy);
  if (!app || !detail)
    throw new Error("Missing Store mod detail for " + mod.id);
  const names: Partial<Record<Mod["id"], string>> = copy.modNames;
  const name = names[mod.id] ?? modName(mod.id);
  const host = modHostText(app, detail.alternative, copy);
  const title = [
    "id" in detail ? detail.task : name,
    app.name,
    detail.alternative
      ? copy.modDetail.alternativeTitle.replace(
          "{{product}}",
          detail.alternative,
        )
      : "Agent-Native",
  ].join(" · ");
  const summaries: Partial<Record<Mod["id"], string>> = copy.modSummaries;
  const summary = summaries[mod.id] ?? modSummary(mod.id);
  const description =
    "id" in detail
      ? detail.workflow.split(/(?<=[.!?])\s+|(?<=[。।])\s*/u)[0] + " " + host
      : summary + " " + host;
  return { path: storeModPath(mod), title, description, name, app, detail };
}

export function modComparison(mod: Mod) {
  const product = modDetail(mod)?.alternative;
  return product
    ? alternativesForApp(mod.app).find((guide) => guide.name === product)
    : undefined;
}

function comparisonLink(
  guide: { name: string; path: string },
  title = enUS.alternatives.title,
  locale?: DocsLocale,
) {
  return (
    "[" +
    title.replace("{{product}}", guide.name) +
    "](" +
    sitePathForLocale(guide.path, locale) +
    ")"
  );
}

function modMarkdown(
  mod: Mod,
  { title, app, detail, name }: ReturnType<typeof storeModPage>,
  messages: Pick<typeof enUS, "store" | "alternatives">,
  locale: DocsLocale,
) {
  const guide = modComparison(mod);
  const path = (href: string) => sitePathForLocale(href, locale);
  const sister = "id" in detail ? detail.sister : undefined;
  const sibling = sister && storeApps.find((entry) => entry.id === sister.app);
  const summaries: Partial<Record<Mod["id"], string>> =
    messages.store.modSummaries;
  const alt =
    "id" in detail ? detail.alt : messages.store.modImages[detail.key].after;
  return [
    "# " + title,
    "",
    "id" in detail ? name : (summaries[mod.id] ?? modSummary(mod.id)),
    "",
    modHostText(app, detail.alternative, messages.store),
    "",
    detail.workflow,
    ...(mod.app === "univer" ? ["", messages.store.univerLimit] : []),
    "",
    ...("openApp" in mod ? [] : [messages.store.modDetail.customize, ""]),
    `[${messages.store.download}](${path("/download/") + storeDownloadHash({ type: "mod", id: mod.id })})`,
    "",
    ...("id" in detail && detail.before
      ? [`![${detail.before.alt}](${detail.before.screenshot})`, ""]
      : []),
    ...(!("id" in detail)
      ? [
          `![${messages.store.modImages[detail.key].before}](${detail.before})`,
          "",
        ]
      : []),
    `![${alt}](${detail.screenshot})`,
    ...("id" in detail && detail.discussion
      ? ["", `[${detail.discussion.label}](${detail.discussion.url})`]
      : []),
    ...(sister && sibling
      ? [
          "",
          `[${sibling.name} · ${modName(sister.id)}](${path(storeModPath(sister))})`,
        ]
      : []),
    "",
    `[${app.name}](${path(storeAppPage(app).path)}) · [${messages.store.seeAllMods}](${path(modsHub.path)})`,
    ...(guide
      ? ["", comparisonLink(guide, messages.alternatives.title, locale)]
      : []),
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
  const { comparison, description } = listingText(app.id, copy);
  return {
    path: sitePathForLocale("/apps/store/" + app.id),
    title: app.name.startsWith("Agent-Native ")
      ? app.name
      : [app.name, comparison, "Agent-Native"].filter(Boolean).join(" · "),
    description,
    listed: storeApps.some((entry) => entry.id === app.id),
  };
}

export function appsMarkdown() {
  return [
    "# Agent-Native Apps",
    "",
    enUS.store.intro,
    "",
    `[${enUS.alternatives.hub}](/apps/alternatives/) · [${enUS.guides.mods}](${modsHub.path})`,
    "",
    ...appGroups.flatMap(({ id }) => [
      "## " + enUS.store[id],
      "",
      ...appsInGroup(id).map((app) => {
        const page = storeAppPage(app);
        return [
          `- [${app.name}](${page.path}) · ${page.description}`,
          ...alternativesForApp(app.id).map((guide) => comparisonLink(guide)),
        ].join(" · ");
      }),
      "",
    ]),
  ].join("\n");
}

export function buildModPages(
  locale: DocsLocale,
  messages: Pick<typeof enUS, "store" | "alternatives">,
) {
  return mods
    .filter((mod) => publicMod(mod.id) && isModIndexable(mod))
    .map((mod) => {
      const page = storeModPage(mod, messages.store);
      return {
        path: sitePathForLocale(page.path, locale),
        title: page.title,
        description: page.description,
        markdown: modMarkdown(mod, page, messages, locale),
      };
    });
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
  const pages = storeApps.map((app) => {
    const related = modsForApp(app.id);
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
        `- [${isLinuxOnly(app.id) ? enUS.downloadPage.platforms.linux.primary : enUS.store.download}](/download/${storeDownloadHash({ type: "app", id: app.id })})`,
        `- [${enUS.store.all}](/apps/)`,
        "",
      ].join("\n"),
    };
  });
  return [
    ...pages,
    ...buildModPages("en-US", enUS),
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
