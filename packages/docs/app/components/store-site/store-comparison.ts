import type en from "../../i18n/en-US";
import type { DocsLocale } from "../docs-locale";
import { alternativesGuide, type PageOrders, withoutPictures } from "./guides";
import { guideData } from "./guides/comparisons";
import { searchDescriptions } from "./guides/search-descriptions";
import { alternativeGuide } from "./store-alternative-guides";
import {
  alternatives,
  alternativesPath,
  guideAppNames,
  guideApps,
  orderedApps,
  type Comparison,
} from "./store-alternatives-data";
import { editorChoice } from "./store-choices";
import { appScreenshots } from "./store-content";
import { designComparison } from "./store-design-comparisons";
import { notPlainlyOpenSource } from "./store-license";
import { listingCopy, listingText, screenshotAlt } from "./store-listing-copy";
import { modDetail } from "./store-mod-details";
import { modSummary } from "./store-mods-copy";
import { featuredMods, isReleasedMod, modsForApp } from "./store-mods-data";
import { modsHub, modsIntroId } from "./store-pages";

// Shared copy for the English comparison guides and their Markdown editions.
export const modGuide = {
  name: "What are mods?", // i18n-ignore: English guides and reviews only.
  about: { path: modsHub.path, hash: "#" + modsIntroId },
  example: "For example, try",
};

export { notPlainlyOpenSource };

export function guideTitle(
  guide: Comparison,
  locale: string,
  fallback: string,
) {
  return locale === "en-US"
    ? "Best free " + guide.name + " alternatives in 2027"
    : fallback;
}

export function comparisonPage(
  locale: DocsLocale,
  messages: Pick<typeof en, "store" | "alternatives"> &
    Partial<Pick<typeof en, "psdFidelity">>,
  guide?: Comparison,
  orders: PageOrders = {},
) {
  const { alternatives: copy, store } = messages;
  const path = guide?.path ?? alternativesPath;
  const shared =
    locale === "en-US" && !guideData(guide?.slug) ? guide?.slug : undefined;
  const decision = shared ? designComparison(shared) : undefined;
  const choice = shared ? editorChoice(shared) : undefined;
  const psd = messages.psdFidelity;
  const references =
    guide?.slug === "photoshop" && locale !== "en-US"
      ? editorChoice(guide.slug)
      : undefined;
  const sourceKeys = [
    "source0",
    "source1",
    "source2",
    "source3",
    "source4",
    "source5",
  ] as const;
  const readingNotes =
    references && psd
      ? {
          voices: references.voices.map(({ url }) => ({
            url,
            label: psd.voiceLabel,
            body: psd.voiceBody,
          })),
          sources: references.sources.map(({ url }, i) => {
            const key = sourceKeys.at(i);
            if (!key) throw new Error("Missing Photoshop source label");
            return { url, label: psd[key] };
          }),
        }
      : undefined;
  const titleFor = (entry: Comparison, label: string) =>
    guideTitle(
      entry,
      locale,
      entry.slug === "tldraw"
        ? copy.diagram.title
        : label.replace("{{product}}", entry.name),
    );
  const cover = guide ?? alternatives.at(0);
  if (!cover) throw new Error("The alternatives hub needs a featured guide");
  const listed = orderedApps(cover, locale, orders);
  const primary =
    listed.find((app) => app.id === decision?.app) ?? listed.at(0);
  const title = guide
    ? titleFor(
        guide,
        primary && listed.length === 1
          ? locale === "en-US"
            ? primary.name +
              (notPlainlyOpenSource.has(primary.id)
                ? ", a free alternative to {{product}}"
                : ", a free, open-source alternative to {{product}}")
            : primary.name +
              " · " +
              (notPlainlyOpenSource.has(primary.id)
                ? "{{product}}"
                : store.freeAlternative)
          : copy.title,
      )
    : copy.hub;
  if (guide && !Object.hasOwn(copy.trials, guide.slug)) {
    throw new Error(
      "Missing switching advice for " + guide.slug + " in " + locale,
    );
  }
  const reading = shared ? alternativeGuide(shared) : undefined;
  const lead =
    locale === "en-US" ? alternativesGuide(guide?.slug)?.lead : undefined;
  const trial = guide
    ? copy.trials[guide.slug as keyof typeof copy.trials]
    : copy.intro;
  const introduction =
    guide?.slug === "excel" && !reading && !lead
      ? trial + " " + store.univerLimit
      : (lead ?? choice?.lead ?? reading?.lead ?? trial);
  const guideCopy: Partial<Record<string, { task: string }>> = store.modGuides;
  const names: Partial<Record<string, string>> = store.modNames;
  const summaries: Partial<Record<string, string>> = store.modSummaries;
  const apps = guide ? listed : [];
  const tasks = apps.flatMap((app) => {
    const available = modsForApp(app.id).flatMap((mod) => {
      if (!isReleasedMod(mod)) return [];
      if (locale !== "en-US" && !names[mod.id]?.trim()) return [];
      const summary =
        locale === "en-US"
          ? modSummary(mod.id)
          : (guideCopy[mod.id]?.task ??
            summaries[mod.id] ??
            (mod.id === "simple-sidebar"
              ? store.sidebarMod
              : mod.id === "browser-element-picker"
                ? store.pickerMod
                : undefined));
      return summary?.trim() ? [{ mod, summary, host: app.name }] : [];
    });
    if (locale !== "en-US") return available;
    // Lead with a verified example or a Store pick. Keep the rest in catalog order.
    const lead =
      available.find(({ mod }) => modDetail(mod)?.verifiedInApp) ??
      available.find(({ mod }) => featuredMods.includes(mod));
    return lead
      ? [lead, ...available.filter((task) => task !== lead)]
      : available;
  });
  const items = guide
    ? apps.map((app) => ({
        name: app.name,
        path: "/apps/store/" + app.id + "/",
        description:
          reading?.options[app.id]?.fit ?? listingText(app.id, store).summary,
        features:
          locale === "en-US" ? listingCopy(app.id)?.features : undefined,
        image:
          (withoutPictures(app.id) ? undefined : appScreenshots(app)[0]?.src) ??
          "/store-preview/icons/" + app.icon,
        source: app.source,
      }))
    : alternatives.map((entry) => ({
        name: titleFor(entry, copy.linkTitle),
        path: entry.path,
        description: guideAppNames(entry, locale, orders),
        features: undefined,
        image:
          (guideApps(entry, locale).length
            ? undefined
            : alternativesGuide(entry.slug)?.original.slides?.[0]?.src) ??
          entry.shot.src,
        source: "",
      }));
  const description = introduction.replaceAll("**", "");
  const shot = withoutPictures((primary ?? cover.cover).id)
    ? undefined
    : (choice?.artwork ??
      (primary && appScreenshots(primary).at(0)) ??
      cover.shot);
  return {
    title,
    description,
    /** For search results. The page itself opens with `description`. */
    searchDescription:
      (locale === "en-US" && guide && searchDescriptions[guide.slug]) ||
      description,
    path,

    items,
    orders,
    tasks,
    locale,
    choice,
    readingNotes,
    reading,
    decision,
    reverse:
      guide?.slug === "tldraw" && choice
        ? "Keep the original Excalidraw file if you plan to revise the diagram. Pasting either version back into Excalidraw gave us the labels in a single text box. The boxes and arrows were only editable when we pasted into tldraw."
        : undefined,
    /** The app `shot` and `imageAlt` belong to. */
    primaryId: primary?.id,
    /** Unset when the first app has no picture we may show. */
    shot,
    imageAlt:
      decision?.alt ??
      (shot && screenshotAlt(shot.src, store)) ??
      (primary ?? cover.cover).name,
    hub: copy.hub,
    appsLabel: store.apps,
  };
}
