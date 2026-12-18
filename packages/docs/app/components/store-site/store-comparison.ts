import type en from "../../i18n/en-US";
import type { DocsLocale } from "../docs-locale";
import {
  alternatives,
  alternativesPath,
  type Comparison,
} from "./store-alternatives-data";
import { appScreenshots } from "./store-content";
import { listingCopy } from "./store-listing-copy";
import { modsForApp } from "./store-mods-data";

export function comparisonPage(
  locale: DocsLocale,
  messages: Pick<typeof en, "store" | "alternatives">,
  guide?: Comparison,
) {
  const { alternatives: copy, store } = messages;
  const path = guide?.path ?? alternativesPath;
  const title = guide
    ? copy.title.replace("{{product}}", guide.name)
    : copy.hub;
  const cover = guide ?? alternatives.at(0);
  if (!cover) throw new Error("The alternatives hub needs a featured guide");
  const primary = cover.apps[0];
  const summary = (id: string) =>
    store.summaries[id as keyof typeof store.summaries];
  const description = guide
    ? copy.intro.replace(
        "{{apps}}",
        new Intl.ListFormat(locale, { type: "disjunction" }).format(
          guide.apps.map((app) => app.name),
        ),
      ) +
      " " +
      (guide.apps.length === 1 ? summary(primary.id) : store.intro)
    : store.tagline;
  const host = guide?.apps.find((app) => modsForApp(app.id).length > 0);
  if (guide && !Object.hasOwn(copy.trials, guide.slug)) {
    throw new Error(
      "Missing switching advice for " + guide.slug + " in " + locale,
    );
  }
  const questions = guide
    ? [
        {
          q: copy.test.replace("{{product}}", guide.name),
          a: copy.trials[guide.slug as keyof typeof copy.trials],
        },
        {
          q: copy.customize.replace("{{app}}", primary.name),
          a:
            guide.slug === "figma"
              ? copy.tryMods + " " + copy.swatches
              : host === primary
                ? copy.tryMods
                : store.promptBody,
        },
        ...(host
          ? [
              {
                q: copy.where,
                a: copy.answer
                  .replace("{{app}}", host.name)
                  .replace("{{product}}", guide.name),
              },
            ]
          : []),
      ]
    : [];
  const items = guide
    ? guide.apps.map((app) => ({
        name: app.name,
        path: "/apps/store/" + app.id + "/",
        description: summary(app.id),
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
    questions,
    items,
    locale,
    shot: cover.shot,
    imageAlt: primary.name,
    hub: copy.hub,
    appsLabel: store.apps,
  };
}
