import enUS from "../../i18n/en-US";
import {
  routeLocaleFromPathname,
  sitePathForLocale,
  type DocsLocale,
} from "../docs-locale";
import { reviewFor } from "./guides";
import { creditText, fullCreditsMarkdown } from "./guides/markdown";
import { pictureCredit } from "./guides/picture-credits";
import { fullModCredits } from "./guides/works";
import { alternativesForApp } from "./store-alternatives-data";
import { appDescriptions, appHighlights } from "./store-app-descriptions";
import {
  apps,
  appGroups,
  appsInGroup,
  isLinuxOnly,
  isReleased,
  storeApps,
  withdrawnMods,
} from "./store-content";
import { storeDownloadHash } from "./store-destination";
import { stripHighlights } from "./store-highlights";
import { notPlainlyOpenSource } from "./store-license";
import { listingCopy, listingText } from "./store-listing-copy";
import { modBenefits } from "./store-mod-benefits";
import {
  hasPublicModPage,
  isModIndexable,
  modDetail,
} from "./store-mod-details";
import { exerciseSample, modExample, stepsSample } from "./store-mod-examples";
import {
  type HostApp,
  installCommand,
  needsTerminal,
  publicHost,
  unlistedHosts,
} from "./store-mod-hosts";
import { listingModIntro } from "./store-mod-ideas";
import { modsInOrder } from "./store-mod-order";
import { modName, modSummary } from "./store-mods-copy";
import {
  isReleasedMod,
  mods,
  modsForApp,
  modVideo,
  type Mod,
} from "./store-mods-data";
import { labels } from "./store-photo-report-data";
import { reviewLinkLabel } from "./store-review-data";
import {
  reviewSampleCopy,
  reviewSampleMarkdown,
  reviewSample,
} from "./store-review-samples";
import type { useStorePath } from "./store-site-flag";

export const modsIntroId = "what-are-mods";

export const RETIRED_MOD_REDIRECTS: Readonly<Record<string, string>> = {
  "excalidraw-dark": "/apps/store/excalidraw/",
};

export function retiredModRedirect(id: string | undefined | null) {
  return id && Object.hasOwn(RETIRED_MOD_REDIRECTS, id)
    ? RETIRED_MOD_REDIRECTS[id]
    : undefined;
}

export function modsHubPage(
  messages: Pick<typeof enUS, "guides" | "store"> = enUS,
) {
  return {
    path: "/apps/mods/",
    title: messages.store.modsWhat.title + " · Agent-Native",
    description: messages.store.modsWhat.body,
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
  const app = publicHost(mod.app);
  const detail = modDetail(mod, copy);
  if (!app) throw new Error("Missing Store page for " + mod.id);
  const names: Partial<Record<Mod["id"], string>> = copy.modNames;
  const name = stripHighlights(names[mod.id] ?? modName(mod.id));
  const task = stripHighlights(detail && "id" in detail ? detail.task : name);
  const subject = task === name ? name : name + ": " + task;
  const title = subject.includes(app.name)
    ? subject
    : subject + " · " + app.name;
  const summaries: Partial<Record<Mod["id"], string>> = copy.modSummaries;
  const description = stripHighlights(summaries[mod.id] ?? modSummary(mod.id));
  return { path: storeModPath(mod), title, description, name, app, detail };
}

// English app reviews take precedence over the main comparison. Keep other
// comparisons in the related section, without repeating the primary link.
export function listingGuides(appId: string, locale: string) {
  const guides = alternativesForApp(appId, locale);
  const review = locale === "en-US" ? reviewFor(appId) : undefined;
  const alternative = listingCopy(appId)?.alternative;
  const comparisonGuide = guides.find((guide) => guide.name === alternative);
  return {
    review,
    comparisonGuide,
    readingPath: review?.path ?? comparisonGuide?.path,
    relatedGuides: review
      ? guides
      : guides.filter((guide) => guide !== comparisonGuide),
  };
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
  { app, name }: ReturnType<typeof storeModPage>,
  detail: NonNullable<ReturnType<typeof modDetail>>,
  messages: Pick<typeof enUS, "store" | "alternatives" | "templateLanding">,
  locale: DocsLocale,
) {
  const benefits = modBenefits(mod.id, locale);
  const example = modExample(mod.id, locale);
  const sample = stepsSample(mod.id);
  const exercise = example && exerciseSample(example);
  const path = (href: string) => sitePathForLocale(href, locale);
  const command = installCommand(mod);
  const intro = ("id" in detail && detail.intro) || example?.intro;
  const host = storeApps.some((entry) => entry.id === app.id)
    ? `[${app.name}](${path(storeAppPage(app).path)})`
    : app.name;
  const sister = "id" in detail ? detail.sister : undefined;
  const sibling = sister && storeApps.find((entry) => entry.id === sister.app);
  const summaries: Partial<Record<Mod["id"], string>> =
    messages.store.modSummaries;
  // A clip that plays alone takes the place of the older pictures here too.
  const clip = modVideo(mod);
  const still = clip?.alone;
  const credited = (picture: string) => {
    const src = picture.split("?")[0] ?? "";
    return (
      creditText(src, messages) +
      (pictureCredit(src)?.credits.some(({ license }) => license)
        ? " · " +
          fullCreditsMarkdown(
            messages.templateLanding.assets.imageCredits,
            fullModCredits,
          )
        : "")
    );
  };
  const alt =
    "id" in detail ? detail.alt : messages.store.modImages[detail.key].after;
  return [
    "# " + name,
    "",
    messages.store.modDetail.host.replace("{{app}}", host),
    ...(withdrawnMods.has(mod.id)
      ? ["", messages.store.modDetail.unavailable.replace("{{name}}", name)]
      : []),
    ...(isLinuxOnly(mod.app) ? ["", messages.store.linuxOnly] : []),
    "",
    ...(benefits
      ? [
          benefits.intro,
          "",
          ...benefits.points.map((point) => "- " + point),
          "",
          benefits.howTo,
        ]
      : [
          "## " +
            ("id" in detail
              ? detail.task
              : (summaries[mod.id] ?? modSummary(mod.id))),
          ...(intro ? ["", intro] : []),
          "",
          detail.workflow,
        ]),
    ...(sample ? ["", "~~~" + (example?.language ?? ""), sample, "~~~"] : []),
    ...(mod.app === "univer" ? ["", messages.store.univerLimit] : []),
    "",
    ...(example
      ? [
          "## " + example.heading,
          "",
          example.example,
          "",
          ...(exercise
            ? ["~~~" + (example.language ?? "tsv"), exercise, "~~~", ""]
            : []),
        ]
      : []),
    ...("openApp" in mod && !withdrawnMods.has(mod.id)
      ? [
          messages.store.modDetail.selectMod
            .replace("{{app}}", app.name)
            .replace("{{name}}", name),
          "",
        ]
      : []),
    ...(isReleasedMod(mod) && !needsTerminal(mod)
      ? [
          `[${messages.store.modDetail.get}](${path("/download/") + storeDownloadHash({ type: "mod", id: mod.id })})`,
          "",
        ]
      : []),
    ...(command
      ? [
          "~~~sh\n" +
            command +
            "\n~~~" +
            ("id" in detail && detail.requires ? "\n\n" + detail.requires : ""),
          "",
        ]
      : []),
    ...(still
      ? [
          `![${locale === "en-US" ? still.alt : name}](${still.poster})` +
            credited(clip.src),
        ]
      : [
          ...("id" in detail && detail.before
            ? [`![${detail.before.alt}](${detail.before.screenshot})`, ""]
            : []),
          ...(!("id" in detail)
            ? [
                `![${messages.store.modImages[detail.key].before}](${detail.before})`,
                "",
              ]
            : []),
          `![${alt}](${detail.screenshot})` + credited(detail.screenshot),
          ...("id" in detail && detail.secondary
            ? ["", `![${detail.secondary.alt}](${detail.secondary.screenshot})`]
            : []),
          ...("id" in detail && detail.action
            ? ["", `![${detail.action.alt}](${detail.action.screenshot})`]
            : []),
        ]),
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
    `${host} · [${messages.store.seeAllMods}](${path(modsHub.path)})`,
    "",
  ].join("\n");
}

export function modHref(path: ReturnType<typeof useStorePath>, mod: Mod) {
  return path(publicMod(mod.id) ? storeModPath(mod) : modsHub.path);
}

/** Where an old address for a mod or the Mods list lives now. */
export function storeSharePath(url: URL) {
  const params = url.searchParams;
  const locale = routeLocaleFromPathname(url.pathname);
  const onHub = /\/apps\/mods\/?$/.test(url.pathname);
  if (!onHub && params.get("tab") !== "mods") return;
  const modParam = params.get("mod");
  const retired = retiredModRedirect(modParam);
  if (retired) return sitePathForLocale(retired, locale);
  const selected = publicMod(modParam);
  if (selected) return sitePathForLocale(storeModPath(selected), locale);
  // The hub ignores an unknown mod. Netlify can copy the query onto a redirect,
  // so sending the hub to itself would never end.
  if (onHub) return;
  const hub = sitePathForLocale(modsHub.path, locale);
  const filters = new URLSearchParams();
  for (const key of ["app", "q", "category"]) {
    const value = params.get(key);
    if (value !== null) filters.set(key, value);
  }
  return filters.size ? hub + "?" + filters : hub;
}

export function storeAppPage(
  app: Pick<HostApp, "id" | "name">,
  copy = enUS.store,
) {
  const listed = storeApps.some((entry) => entry.id === app.id);
  const { comparison, description } = listingText(app.id, copy);
  return {
    path: sitePathForLocale("/apps/store/" + app.id),
    title: stripHighlights(
      app.name.startsWith("Agent-Native ")
        ? app.name
        : [app.name, comparison, "Agent-Native"].filter(Boolean).join(" · "),
    ),
    description: listed ? stripHighlights(description) : app.name,
    listed,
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
          ...alternativesForApp(app.id, "en-US").map((guide) =>
            comparisonLink(
              guide,
              notPlainlyOpenSource.has(app.id)
                ? enUS.alternatives.linkTitle
                : undefined,
            ),
          ),
        ].join(" · ");
      }),
      "",
    ]),
  ].join("\n");
}

export function buildModPages(
  locale: DocsLocale,
  messages: Pick<typeof enUS, "store" | "alternatives" | "templateLanding">,
) {
  return mods
    .filter((mod) => publicMod(mod.id) && isModIndexable(mod))
    .flatMap((mod) => {
      const page = storeModPage(mod, messages.store);
      if (!page.detail) return [];
      return {
        path: sitePathForLocale(page.path, locale),
        title: page.title,
        description: page.description,
        markdown: modMarkdown(mod, page, page.detail, messages, locale),
      };
    });
}

export function buildLocalizedAppPages(
  locale: DocsLocale,
  messages: Pick<typeof enUS, "store">,
) {
  return storeApps.map((app) => {
    const { path, title, description } = storeAppPage(app, messages.store);
    return { path: sitePathForLocale(path, locale), title, description };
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
    return (
      "- " +
      label +
      " · " +
      modSummary(mod.id) +
      (withdrawnMods.has(mod.id)
        ? " · " + enUS.store.modDetail.unavailable.replace("{{name}}", name)
        : "")
    );
  }
  const pages = storeApps.map((app) => {
    const related = modsForApp(app.id);
    const listing = listingCopy(app.id);
    const { review, readingPath, relatedGuides } = listingGuides(
      app.id,
      "en-US",
    );
    const { path, title, description } = storeAppPage(app);
    const sample = review && reviewSample(review);
    return {
      path,
      title,
      description,
      markdown: [
        `# ${app.name}`,
        "",
        description,
        "",
        ...(
          appDescriptions[app.id] ?? (listing ? [listing.overview] : [])
        ).flatMap((paragraph) => [paragraph, ""]),
        ...(appHighlights[app.id] ?? listing?.features.slice(0, 3) ?? []).map(
          (feature) => "- " + feature,
        ),
        "",
        ...(readingPath
          ? [
              "[" +
                (review
                  ? sample
                    ? reviewSampleCopy.more(sample.apps[0])
                    : reviewLinkLabel(app.name)
                  : enUS.store.fullComparison) +
                "](" +
                readingPath +
                ")",
              "",
            ]
          : []),
        ...(sample ? reviewSampleMarkdown(sample, labels, review.path) : []),
        ...(related.length
          ? [
              "## " + enUS.guides.mods,
              "",
              listingModIntro(app.id, app.name),
              "",
              ...modsInOrder(related).map(modBullet),
              "",
            ]
          : []),
        ...relatedGuides.map(
          (guide) =>
            "- " +
            comparisonLink(
              guide,
              notPlainlyOpenSource.has(app.id)
                ? enUS.alternatives.linkTitle
                : undefined,
            ),
        ),
        ...(app.source ? [`- [${enUS.store.source}](${app.source})`] : []),
        ...(isReleased(app.id)
          ? [
              `- [${isLinuxOnly(app.id) ? enUS.downloadPage.platforms.linux.primary : enUS.store.download}](/download/${storeDownloadHash({ type: "app", id: app.id })})`,
            ]
          : []),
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
        "# " + enUS.store.modsWhat.title,
        "",
        modsHub.description,
        "",
        enUS.store.modsWhat.developers +
          " [" +
          enUS.store.modsWhat.guide +
          "](/docs/mods/)",
        "",
        ...[...apps, ...unlistedHosts].flatMap((app) => {
          const list = modsForApp(app.id);
          if (!list.length) return [];
          return [
            "## " +
              (unlistedHosts.some((host) => host.id === app.id)
                ? app.name
                : "[" + app.name + "](" + storeAppPage(app).path + ")"),
            "",
            ...list.map(modBullet),
            "",
          ];
        }),
      ].join("\n"),
    },
  ];
}
