import type en from "../../i18n/en-US";
import type { DocsLocale } from "../docs-locale";
import { alternativeGuide } from "./store-alternative-guides";
import {
  alternatives,
  alternativesPath,
  type Comparison,
} from "./store-alternatives-data";
import { editorChoice } from "./store-choices";
import { appScreenshots } from "./store-content";
import { designComparison } from "./store-design-comparisons";
import { listingCopy, listingText } from "./store-listing-copy";
import { isModIndexable, modDetail } from "./store-mod-details";
import { modSummary } from "./store-mods-copy";
import { featuredMods, modsForApp } from "./store-mods-data";
import { modsHub, modsIntroId } from "./store-pages";

// Shared copy for the English comparison guides and their Markdown editions.
export const modGuide = {
  name: "Mods",
  about: { path: modsHub.path, hash: "#" + modsIntroId },
  intro: " change how an app looks or works. Install one below or ",
  action: "make your own",
  end: " by describing the change you want.",
  path: "/docs/mods",
  hash: "#make-your-own-mod",
  example: "For example, try",
};

export function guideTitle(
  guide: Comparison,
  locale: string,
  fallback: string,
) {
  if (locale === "en-US") {
    if (guide.slug === "vs-code") return "Open-source alternatives to VS Code";
    if (guide.slug === "capcut") return "FilmCraft vs. CapCut";
    if (guide.slug === "arc") return "Moving from Arc to Zen Browser";
    if (guide.slug === "google-photos") return "Immich vs Google Photos";
    if (guide.slug === "onenote")
      return "NoteCraft for quick sketches alongside OneNote";
    if (guide.slug === "google-calendar")
      return "Using Agent-Native Calendar with Google Calendar";
    if (guide.slug === "gmail") return "Using Agent-Native Mail with Gmail";
    if (guide.slug === "superhuman") return "Agent-Native Mail vs Superhuman";
    if (guide.slug === "chatgpt") return "Open WebUI as a ChatGPT alternative";
    if (guide.slug === "outlook")
      return "Inside the MailCraft demo for Outlook users";
    if (guide.slug === "amplitude") return "PostHog vs Amplitude";
    if (guide.slug === "powerpoint")
      return "DeckCraft and Open Slide, free PowerPoint alternatives";
  }
  return (
    (locale === "en-US" ? editorChoice(guide.slug)?.title : undefined) ??
    fallback
  );
}

export function comparisonPage(
  locale: DocsLocale,
  messages: Pick<typeof en, "store" | "alternatives">,
  guide?: Comparison,
) {
  const { alternatives: copy, store } = messages;
  const path = guide?.path ?? alternativesPath;
  const decision =
    locale === "en-US" && guide ? designComparison(guide.slug) : undefined;
  const choice =
    locale === "en-US" && guide ? editorChoice(guide.slug) : undefined;
  const titleFor = (entry: Comparison, label: string) =>
    guideTitle(
      entry,
      locale,
      entry.slug === "tldraw"
        ? copy.diagram.title
        : label.replace("{{product}}", entry.name),
    );
  const title = guide
    ? titleFor(
        guide,
        guide.apps.length === 1
          ? locale === "en-US"
            ? guide.apps[0].name +
              ", a free, open-source alternative to {{product}}"
            : guide.apps[0].name + " · " + store.freeAlternative
          : copy.title,
      )
    : copy.hub;
  const cover = guide ?? alternatives.at(0);
  if (!cover) throw new Error("The alternatives hub needs a featured guide");
  const primary =
    cover.apps.find((app) => app.id === decision?.app) ?? cover.apps[0];
  if (guide && !Object.hasOwn(copy.trials, guide.slug)) {
    throw new Error(
      "Missing switching advice for " + guide.slug + " in " + locale,
    );
  }
  const reading =
    locale === "en-US" && guide ? alternativeGuide(guide.slug) : undefined;
  const trial = guide
    ? copy.trials[guide.slug as keyof typeof copy.trials]
    : copy.intro;
  const introduction =
    guide?.slug === "excel" && !reading
      ? trial + " " + store.univerLimit
      : (choice?.lead ?? reading?.lead ?? trial);
  const guideCopy: Partial<Record<string, { task: string }>> = store.modGuides;
  const summaries: Partial<Record<string, string>> = store.modSummaries;
  const apps = guide
    ? [primary, ...guide.apps.filter((app) => app !== primary)]
    : [];
  const tasks = apps.flatMap((app) => {
    const available = modsForApp(app.id).flatMap((mod) => {
      const summary =
        locale === "en-US"
          ? modSummary(mod.id)
          : (guideCopy[mod.id]?.task ?? summaries[mod.id]);
      return summary && (locale === "en-US" || isModIndexable(mod))
        ? [{ mod, summary, host: app.name }]
        : [];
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
          appScreenshots(app)[0]?.src ?? "/store-preview/icons/" + app.icon,
        source: app.source,
      }))
    : alternatives.map((entry) => ({
        name: titleFor(entry, copy.linkTitle),
        path: entry.path,
        description: entry.apps.map((app) => app.name).join(", "),
        features: undefined,
        image: entry.shot.src,
        source: "",
      }));
  return {
    title,
    description: introduction.replaceAll("**", ""),
    path,

    items,
    tasks,
    locale,
    choice,
    reading,
    decision,
    reverse:
      guide?.slug === "tldraw" && choice
        ? "Keep the original Excalidraw file if you plan to revise the diagram. Pasting either version back into Excalidraw gave us the labels in a single text box. The boxes and arrows were only editable when we pasted into tldraw."
        : undefined,
    primaryId: primary.id,
    shot: choice?.artwork ?? appScreenshots(primary).at(0) ?? cover.shot,
    imageAlt: decision?.alt ?? primary.name,
    hub: copy.hub,
    appsLabel: store.apps,
  };
}
