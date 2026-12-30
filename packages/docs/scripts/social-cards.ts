import { existsSync } from "node:fs";
import { join } from "node:path";

import {
  benchmarkIndex,
  benchmarkMethodology,
} from "../app/components/store-site/benchmark-pages";
import { darkroomExample } from "../app/components/store-site/darkroom-example";
import { outsideApp, reviews } from "../app/components/store-site/guides";
import { reviewsDirectory } from "../app/components/store-site/reviews-directory";
import {
  alternatives,
  alternativesPath,
} from "../app/components/store-site/store-alternatives-data";
import { comparisonPage } from "../app/components/store-site/store-comparison";
import {
  apps,
  appScreenshots,
  storeApps,
} from "../app/components/store-site/store-content";
import {
  appIcon,
  brandIcon,
} from "../app/components/store-site/store-even-icon";
import { stripHighlights } from "../app/components/store-site/store-highlights";
import { notPlainlyOpenSource } from "../app/components/store-site/store-license";
import {
  listingCopy,
  listingText,
} from "../app/components/store-site/store-listing-copy";
import {
  modPoster,
  publicMods,
} from "../app/components/store-site/store-mods-data";
import {
  modsHub,
  storeAppPage,
  storeModPage,
  storeModPath,
} from "../app/components/store-site/store-pages";
import { visioGuide } from "../app/components/store-site/task-pages";
import en from "../app/i18n/en-US";

// Use our own captures in place of publisher windows and music that needs
// a separate credit. The same image follows the app across all card types.
const shareShots: Partial<Record<string, string>> = {
  audacity: "guides/audacity/audacity-spectrogram.webp",
  brave: "guides/google-chrome/brave-tabs.webp",
  cadcraft: "guides/cadcraft/twin-vent.png",
  calendar: "social-sources/calendar.jpg",
  clips: "social-sources/clips.jpg",
  deckcraft: "apps/deckcraft-clip.webp",
  designcraft: "guides/designcraft/designcraft-text-wrap-clip.webp",
  effectcraft: "guides/after-effects/effectcraft-graph.webp",
  figcraft: "guides/figcraft/figcraft-share-still.png",
  filmcraft: "guides/filmcraft/filmcraft-desktop-clip.webp",
  gridcraft: "apps/gridcraft-clip.webp",
  jsoncrack: "apps/jsoncrack-clip.webp",
  lapce: "mods/lapce-review-changes.webp",
  lightcraft: "guides/lightroom/compare-lightcraft.webp",
  mail: "guides/mail/workshop-draft.webp",
  mailcraft: "social-sources/mailcraft.jpg",
  materialcraft: "guides/substance-3d-designer/tile-graph-materialcraft.webp",
  memos: "guides/memos/memos-notes.png",
  opendesign: "apps/opendesign-3.webp",
  openpencil: "guides/figma-alternatives/mountain-weather-openpencil.webp",
  openslide: "apps/openslide-2.webp",
  pdfcraft: "apps/pdfcraft-clip.webp",
  photocraft: "apps/photocraft-clip.webp",
  plannotator: "mods/plannotator-check-anchors.webp",
  posthog: "guides/amplitude/dashboard-posthog.webp",
  presenton: "mods/presenton-flag-overflow.webp",
  solidcraft: "guides/solidcraft-review/rounded-corner-solidcraft.webp",
  soundcraft: "apps/soundcraft-clip.webp",
  syncthing: "guides/dropbox/syncthing-dec23-recent.png",
  texturecraft: "guides/substance-3d-painter/camera-texturecraft.webp",
  univer: "social-sources/univer.jpg",
  vectorcraft: "guides/illustrator/vectorcraft-sail-clip.webp",
  wordcraft: "guides/word/wordcraft-report-clip.webp",
};

const galleryApps = ["photocraft", "figcraft", "vectorcraft", "filmcraft"];
const benchmarkApps = ["photocraft", "vectorcraft", "figcraft", "mailcraft"];
const frameworkPicture = "/store-preview/framework/calendar/family.webp";

function appPicture(id: string) {
  const shotPath = shareShots[id];
  if (shotPath) return "/store-preview/" + shotPath;
  const app = apps.find((entry) => entry.id === id);
  const shot = app && appScreenshots(app).at(0);
  return shot?.src.replace(/\?.*$/, "");
}

function picture(id: string) {
  const src = appPicture(id);
  if (!src) throw new Error("Missing listing picture for " + id);
  return src;
}

export interface SocialCard {
  path: string;
  key: string;
  title: string;
  subtitle?: string | undefined;
  icon?: string | undefined;
  pictures: string[];
}

function appSubtitle(id: string) {
  const product = listingCopy(id)?.alternative;
  const text = product
    ? (notPlainlyOpenSource.has(id) ? "" : "Open source ") +
      product +
      " alternative"
    : listingText(id, en.store).summary;
  return text ? stripHighlights(text) : undefined;
}

export const maxTextSubtitle = 60;

export function* socialCards(publicDir: string): Generator<SocialCard> {
  yield {
    path: "/apps/",
    key: "apps/index",
    title: "Find your\nnext app",
    subtitle: "Explore alternatives to Photoshop, Figma and more.",
    pictures: galleryApps.map(picture),
  };
  yield {
    path: modsHub.path,
    key: "mods/index",
    title: "Mods for\nyour apps",
    subtitle: "Add new tools or change how an app looks.",
    pictures: [darkroomExample.before, darkroomExample.after],
  };
  const listedApps = new Set(storeApps.map((app) => app.id));
  for (const app of apps) {
    const src = listedApps.has(app.id) ? picture(app.id) : appPicture(app.id);
    if (!src) continue;
    yield {
      path: storeAppPage(app).path,
      key: "apps/" + app.id,
      title: app.name,
      subtitle: appSubtitle(app.id),
      icon: appIcon(app),
      pictures: [src],
    };
  }
  for (const mod of publicMods) {
    const { app, name, path, description } = storeModPage(mod);
    // The warp demo uses credited nebula photos, and the Snooze tabs
    // still has no source record. Use the host app until new captures land.
    const src =
      mod.id === "photocraft-keep-the-warp" || mod.id === "zen-snooze-tabs"
        ? picture(app.id)
        : (modPoster(mod) ?? picture(app.id));
    yield {
      path,
      key: "mods/" + mod.id,
      title: name,
      subtitle: description,
      icon: appIcon(app),
      pictures: [src],
    };
  }
  for (const review of reviews) {
    const listed = storeApps.find((app) => app.id === review.id);
    const app = listed ?? outsideApp(review.name);
    if (!app) throw new Error("Missing app for " + review.path);
    const heading = review.title.replace(/ (?:in )?20\d\d\b/g, "");
    const colon = heading.indexOf(": ");
    const title = colon < 0 ? heading : heading.slice(0, colon);
    const question = colon < 0 ? undefined : heading.slice(colon + 2);
    const subtitle =
      listed && question && question.length > maxTextSubtitle
        ? appSubtitle(listed.id)
        : question;
    const src = listed ? picture(listed.id) : review.window?.src;
    if (!src) throw new Error("Missing review picture for " + review.path);
    yield {
      path: review.path,
      key: "reviews/" + review.id,
      title,
      subtitle: subtitle?.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase()),
      icon: appIcon(app),
      pictures: [src],
    };
  }
  const directoryCover = reviews.find((review) =>
    storeApps.some((app) => app.id === review.id),
  );
  if (!directoryCover) throw new Error("Missing review directory cover");
  yield {
    path: reviewsDirectory.path,
    key: "reviews/index",
    title: reviewsDirectory.title,
    subtitle:
      reviews
        .slice(0, 2)
        .map((review) => review.name)
        .join(", ") + " and more",
    pictures: [picture(directoryCover.id)],
  };
  yield {
    path: visioGuide.path,
    key: "visio",
    title: visioGuide.title,
    icon: "/store-preview/icons/drawio.svg",
    subtitle: "Compare draw.io, LibreOffice Draw and Lucidchart",
    pictures: ["/store-preview/apps/drawio-2.webp"],
  };
  for (const guide of [undefined, ...alternatives]) {
    const candidates = guide
      ? [guide.cover, ...guide.apps]
      : alternatives.map((item) => item.cover);
    const featured = [...new Set(candidates)];
    const cover = featured.at(0);
    if (!cover) throw new Error("Missing comparison cover");
    const names = featured.slice(0, 2).map((app) => app.name);
    const icon = guide && brandIcon(guide.slug);
    yield {
      path: guide?.path ?? alternativesPath,
      key: guide?.slug ?? "index",
      title: comparisonPage("en-US", en, guide).title.replace(
        / in 20\d\d$/,
        "",
      ),
      subtitle:
        featured.length > 2
          ? names.join(", ") + " and more"
          : names.join(" and ") || undefined,
      icon:
        icon && existsSync(join(publicDir, icon))
          ? icon
          : guide
            ? appIcon(guide.cover)
            : undefined,
      pictures: [
        guide && "href" in guide.cover ? guide.shot.src : picture(cover.id),
      ],
    };
  }
  for (const page of [benchmarkIndex, benchmarkMethodology]) {
    yield {
      path: page.path,
      key:
        page === benchmarkIndex ? "benchmarks/index" : "benchmarks/methodology",
      title:
        page === benchmarkIndex
          ? "Open source\napp benchmarks"
          : "How we\ngrade apps",
      subtitle:
        page === benchmarkIndex
          ? "Compare features, speed and compatibility."
          : "What goes into each score and how we test it.",
      pictures: benchmarkApps.map(picture),
    };
  }
  yield {
    path: "/framework/",
    key: "framework",
    title: "The framework\nfor apps that\nadapt to\nevery user",
    pictures: [frameworkPicture],
  };
}

export function socialCardPaths(pages: readonly { path: string }[]) {
  const paths = new Set(
    pages
      .map((page) => page.path)
      .filter((path) =>
        /^\/(?:apps|apps\/mods|apps\/(?:(?:mods|store)\/[^/]+|reviews(?:\/[^/]+)?|alternatives(?:\/[^/]+)?)|oss-benchmarks(?:\/methodology)?|framework)\/$/.test(
          path,
        ),
      ),
  );
  for (const mod of publicMods) paths.add(storeModPath(mod));
  for (const app of apps) {
    if (appPicture(app.id)) paths.add(storeAppPage(app).path);
  }
  return Array.from(paths);
}
