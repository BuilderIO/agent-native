import type en from "../../i18n/en-US";
import type { DocsLocale } from "../docs-locale";
import {
  alternatives,
  alternativesPath,
  type Comparison,
} from "./store-alternatives-data";
import { editorChoice } from "./store-choices";
import { appScreenshots } from "./store-content";
import { designComparison } from "./store-design-comparisons";
import { listingCopy, listingText } from "./store-listing-copy";
import { isModIndexable } from "./store-mod-details";
import { modSummary } from "./store-mods-copy";
import { modsForApp } from "./store-mods-data";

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
  const title =
    choice?.title ??
    (guide?.slug === "tldraw" ? copy.diagram.title : undefined) ??
    (guide ? copy.title.replace("{{product}}", guide.name) : copy.hub);
  const cover = guide ?? alternatives.at(0);
  if (!cover) throw new Error("The alternatives hub needs a featured guide");
  const primary =
    cover.apps.find((app) => app.id === decision?.app) ?? cover.apps[0];
  if (guide && !Object.hasOwn(copy.trials, guide.slug)) {
    throw new Error(
      "Missing switching advice for " + guide.slug + " in " + locale,
    );
  }
  const trial = guide
    ? copy.trials[guide.slug as keyof typeof copy.trials]
    : store.tagline;
  const description =
    guide?.slug === "excel"
      ? trial + " " + store.univerLimit
      : (choice?.lead ?? trial);
  const guideCopy: Partial<Record<string, { task: string }>> = store.modGuides;
  const summaries: Partial<Record<string, string>> = store.modSummaries;
  const apps = guide
    ? [primary, ...guide.apps.filter((app) => app !== primary)]
    : [];
  const tasks = apps.flatMap((app) =>
    modsForApp(app.id).flatMap((mod) => {
      if (
        decision &&
        mod.id !== decision.mod &&
        !decision.relatedMods.includes(mod.id)
      )
        return [];
      const summary =
        locale === "en-US"
          ? modSummary(mod.id)
          : (guideCopy[mod.id]?.task ?? summaries[mod.id]);
      return summary && (locale === "en-US" || isModIndexable(mod))
        ? [{ mod, summary, host: app.name }]
        : [];
    }),
  );
  const items = guide
    ? apps.map((app) => ({
        name: app.name,
        path: "/apps/store/" + app.id + "/",
        description: decision
          ? listingText(app.id, store).summary
          : listingText(app.id, store).description,
        features:
          locale === "en-US" ? listingCopy(app.id)?.features : undefined,
        image:
          appScreenshots(app)[0]?.src ?? "/store-preview/icons/" + app.icon,
        source: app.source,
      }))
    : alternatives.map((entry) => ({
        name: entry.name,
        path: entry.path,
        description: entry.apps.map((app) => app.name).join(", "),
        features: undefined,
        image: entry.shot.src,
        source: "",
      }));
  return {
    title,
    description,
    path,

    items,
    tasks,
    locale,
    choice,
    decision,
    primaryId: primary.id,
    shot: choice?.artwork ?? appScreenshots(primary).at(0) ?? cover.shot,
    imageAlt: decision?.alt ?? primary.name,
    hub: copy.hub,
    appsLabel: store.apps,
  };
}
