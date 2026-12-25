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
  appScreenshots,
  storeApps,
} from "../app/components/store-site/store-content";
import {
  appIcon,
  brandIcon,
} from "../app/components/store-site/store-even-icon";
import { notPlainlyOpenSource } from "../app/components/store-site/store-license";
import {
  listingCopy,
  listingText,
} from "../app/components/store-site/store-listing-copy";
import { modImage, mods } from "../app/components/store-site/store-mods-data";
import {
  modsHub,
  publicMod,
  storeAppPage,
  storeModPage,
} from "../app/components/store-site/store-pages";
import en from "../app/i18n/en-US";

// Remove a key when its replacement screenshots are published.
export const textOnlyKeys = new Set([
  "apps/appflowy",
  "apps/audacity",
  "apps/brave",
  "apps/cadcraft",
  "apps/calendar",
  "apps/clips",
  "apps/code-server",
  "apps/comfyui",
  "apps/deckcraft",
  "apps/designcraft",
  "apps/drawdb",
  "apps/effectcraft",
  "apps/excalidraw",
  "apps/ghostty",
  "apps/graphviz",
  "apps/hyperframes",
  "apps/immich",
  "apps/jsoncrack",
  "apps/lapce",
  "apps/lightcraft",
  "apps/mail",
  "apps/materialcraft",
  "apps/memos",
  "apps/mermaid",
  "apps/notecraft",
  "apps/open-webui",
  "apps/opendesign",
  "apps/openslide",
  "apps/plannotator",
  "apps/posthog",
  "apps/presenton",
  "apps/solidcraft",
  "apps/soundcraft",
  "apps/squoosh",
  "apps/stackedit",
  "apps/super-productivity",
  "apps/syncthing",
  "apps/univer",
  "apps/wordcraft",
  "apps/zed",
  "apps/zen",
  "mods/appflowy-export-markdown",
  "mods/code-server-vertical-tabs",
  "mods/excalidraw-export-grid",
  "mods/excalidraw-highlight-words",
  "mods/excalidraw-paste-table",
  "mods/excalidraw-tidy-diagram",
  "mods/figcraft-classic-tools",
  "mods/figcraft-stress-test-text",
  "mods/hyperframes-linked-narration",
  "mods/openpencil-merge-shades",
  "mods/openpencil-remap-fonts",
  "mods/openpencil-simulate-colorblindness",
  "mods/openpencil-spacing-guides",
  "mods/openpencil-stress-test-text",
  "mods/openslide-print-handouts",
  "mods/squoosh-limit-size",
  "mods/svgedit-merge-shades",
  "mods/zen-snooze-tabs",
  "reviews/onlyoffice",
  "reviews/vikunja",
]);
// Guides that share a title-only card until a picture is cleared. Every other guide needs a picture card.
export const titleOnlyGuides = new Set([
  "after-effects",
  "amplitude",
  "apple-notes",
  "audition",
  "autocad",
  "chatgpt",
  "cursor",
  "dropbox",
  "gmail",
  "google-calendar",
  "google-chrome",
  "google-docs",
  "google-photos",
  "indesign",
  "lightroom",
  "loom",
  "lucidchart",
  "midjourney",
  "miro",
  "notion",
  "omnigraffle",
  "onenote",
  "pitch",
  "powerpoint",
  "solidworks",
  "substance-3d-designer",
  "superhuman",
  "tinypng",
  "tldraw",
  "todoist",
  "typora",
  "vs-code",
  "warp",
  "word",
]);
const galleryApps = ["photocraft", "figcraft", "vectorcraft", "filmcraft"];
const benchmarkApps = ["photocraft", "vectorcraft", "figcraft", "mailcraft"];
const frameworkPicture = "/store-preview/framework/calendar/family.webp";
/** The app’s first listing picture. */
function picture(id: string) {
  const app = storeApps.find((entry) => entry.id === id);
  const shot = app && appScreenshots(app).at(0);
  if (!shot) throw new Error("Missing listing picture for " + id);
  return shot.src.replace(/\?.*$/, "");
}

export interface SocialCard {
  path: string;
  key: string;
  title: string;
  subtitle?: string | undefined;
  icon?: string | undefined;
  pictures: string[] | null;
  /** An earlier finished card, relative to the public folder. */
  kept?: string | undefined;
}

function appSubtitle(id: string) {
  const product = listingCopy(id)?.alternative;
  return product
    ? (notPlainlyOpenSource.has(id) ? "" : "Open source ") +
        product +
        " alternative"
    : listingText(id, en.store).summary;
}

export const maxTextSubtitle = 60;

export function* socialCards(publicDir: string): Generator<SocialCard> {
  for (const id of new Set([...galleryApps, ...benchmarkApps])) {
    if (textOnlyKeys.has("apps/" + id)) {
      throw new Error(`Gallery cards cannot use excluded app: ${id}`);
    }
  }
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
  for (const app of storeApps) {
    yield {
      path: storeAppPage(app).path,
      key: "apps/" + app.id,
      title: app.name,
      subtitle: appSubtitle(app.id),
      icon: appIcon(app),
      pictures: textOnlyKeys.has("apps/" + app.id) ? null : [picture(app.id)],
    };
  }
  for (const mod of mods) {
    if (!publicMod(mod.id)) continue;
    const { app, name, path, detail } = storeModPage(mod);
    if (!detail) continue;
    const src = textOnlyKeys.has("mods/" + mod.id) ? null : modImage(mod);
    if (src === undefined) throw new Error("Missing picture for " + path);
    yield {
      path,
      key: "mods/" + mod.id,
      title: name,
      subtitle: "A mod for " + app.name,
      icon: appIcon(app),
      pictures: src === null ? null : [src],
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
    yield {
      path: review.path,
      key: "reviews/" + review.id,
      title,
      subtitle: subtitle?.replace(/^\p{Ll}/u, (letter) => letter.toUpperCase()),
      icon: appIcon(app),
      pictures:
        textOnlyKeys.has("apps/" + review.id) ||
        textOnlyKeys.has("reviews/" + review.id)
          ? null
          : listed
            ? [picture(listed.id)]
            : review.window
              ? [review.window.src]
              : null,
    };
  }
  const directoryCover = reviews.find(
    (review) =>
      storeApps.some((app) => app.id === review.id) &&
      !textOnlyKeys.has("apps/" + review.id),
  );
  yield {
    path: reviewsDirectory.path,
    key: "reviews/index",
    title: reviewsDirectory.title,
    subtitle:
      reviews
        .slice(0, 2)
        .map((review) => review.name)
        .join(", ") + " and more",
    pictures: directoryCover ? [picture(directoryCover.id)] : null,
  };
  for (const guide of [undefined, ...alternatives]) {
    const candidates = guide
      ? [guide.cover, ...guide.apps]
      : alternatives.map((item) => item.cover);
    const apps = [...new Set(candidates)];
    const allowed = apps.filter((app) => !textOnlyKeys.has("apps/" + app.id));
    const cover = allowed.at(0);
    const featured = cover ? allowed : apps;
    const names = featured.slice(0, 2).map((app) => app.name);
    const icon = guide && brandIcon(guide.slug);
    const earlier = guide && `../scripts/guide-cards/${guide.slug}.jpg`;
    const kept =
      !cover && earlier && existsSync(join(publicDir, earlier))
        ? earlier
        : undefined;
    if (!cover && !kept && !(guide && titleOnlyGuides.has(guide.slug))) {
      throw new Error(
        "Missing picture card for " + (guide?.path ?? alternativesPath),
      );
    }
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
          : guide && !cover
            ? appIcon(guide.cover)
            : undefined,
      pictures: cover ? [picture(cover.id)] : null,
      kept,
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
  return pages
    .map((page) => page.path)
    .filter((path) =>
      /^\/(?:apps|apps\/mods|apps\/(?:(?:mods|store)\/[^/]+|reviews(?:\/[^/]+)?|alternatives(?:\/[^/]+)?)|oss-benchmarks(?:\/methodology)?|framework)\/$/.test(
        path,
      ),
    );
}
