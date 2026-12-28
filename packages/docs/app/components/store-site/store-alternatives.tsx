import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconChevronDown,
  IconArrowRight,
  IconArrowUpRight,
} from "@tabler/icons-react";
import { useState, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router";

import { localizeStoreHref } from "../docs-locale";
import { buttonClassName } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { benchmarkIndex } from "./benchmark-pages";
import {
  alternativesGuide,
  choiceDetails,
  choiceSource,
  inPageOrder,
  type PageOrders,
  originalGuide,
  reviewFor,
  ungradedApps,
  withoutPictures,
} from "./guides";
import { guideData, sharedEntry } from "./guides/comparisons";
import { needsCredit, pictureCredit } from "./guides/picture-credits";
import { studyPictures, withStudyPictures } from "./guides/study-pictures";
import { switchingFor } from "./guides/switching";
import type { AppGuide, GuideWindow } from "./guides/types";
import {
  alternatives,
  alternativesPath,
  guideAppNames,
  orderedApps,
  storeEdition,
  type Comparison,
} from "./store-alternatives-data";
import { appClip, openingWindow } from "./store-app-clips";
import { AppReview } from "./store-app-review";
import type { RankingRows } from "./store-benchmark-ranking";
import {
  FeedbackBar,
  hasFeedbackQuotes,
  UserFeedback,
} from "./store-community";
import { feedbackFor } from "./store-community-data";
import { modGuide, type comparisonPage } from "./store-comparison";
import { ComparisonQuestions } from "./store-comparison-questions";
import {
  desktopSuites,
  options as customizationOptions,
  prices,
} from "./store-comparison-sources";
import {
  appScreenshots,
  listingCopies,
  appGroups,
  canPromote,
  englishTextExplainsPause,
  groupForApp,
  isListed,
  isPaused,
} from "./store-content";
import { Customization } from "./store-customization";
import { compositorSlides } from "./store-design-comparisons";
import { openPencilSlides } from "./store-design-comparisons";
import { development } from "./store-development";
import { Development } from "./store-development-chart";
import { DiagramTiming } from "./store-diagram-timing";
import { EditorPerformance } from "./store-editor-performance";
import {
  BoardSamples,
  EditorTiming,
  DesignSamples,
} from "./store-editor-timing";
import { EditorWindows, heroGrid, heroText } from "./store-editor-windows";
import { appIcon, brandIcon, EvenIcon } from "./store-even-icon";
import { EvidenceLabels } from "./store-evidence-labels";
import { ExtensionCatalog } from "./store-extension-catalog";
import {
  type Fieldwork,
  type Trial,
  hasGuideTimings,
  primaryTimingNames,
  WorkflowTrial,
  MeasurementsDownload,
} from "./store-fieldwork";
import { PsdFidelity } from "./store-file-fidelity";
import { guideScore } from "./store-file-results";
import { Grade } from "./store-grade";
import { PreviewGrades } from "./store-grade-preview";
import {
  appGrades,
  columnTextKeys,
  GradeTable,
  QuickTake,
  originalGrades,
  type GradedProduct,
} from "./store-grade-table";
import { groupReport } from "./store-group-report-data";
import { GuideIcon, GuideLinks, useGuideTitle } from "./store-guide-links";
import {
  Credits,
  FileCompatibility,
  HowWeGrade,
  Prices,
  RelatedGuides,
  SectionNav,
} from "./store-guide-parts";
import { Highlights, Recommendation } from "./store-highlights";
import { InterfaceGallery, useMeasuredFit } from "./store-interface-gallery";
import {
  publisherScreens,
  interfaceReferences,
} from "./store-interface-sources";
import { screenshotAlt } from "./store-listing-copy";
import { modDetail } from "./store-mod-details";
import { modIntro } from "./store-mod-ideas";
import { AppModList, ModCards } from "./store-mods";
import { modImage } from "./store-mods-data";
import { modName } from "./store-mods-text";
import { MakeModAction, sourceLink, StoreActions } from "./store-open";
import { modHref, modsHub } from "./store-pages";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { type FeatureGrid, featureReport } from "./store-photo-report-data";
import { creditText, PictureCredit } from "./store-picture-credit";
import { recommendationFor } from "./store-recommendations";
import { reviewCopy, reviewLinkLabel } from "./store-review-data";
import {
  developmentReasons,
  gradeColumns,
  gradeCoverage,
  originalValues,
  type OriginalScores,
} from "./store-scoring";
import { useStorePath } from "./store-site-flag";
import { FeatureCard, Shelf, StoreScreenshot } from "./store-tiles";
import { comparisonTrial } from "./store-trial-data";
import { StoreTrial } from "./store-trials";
export type ComparisonMedia = Pick<
  AppGuide,
  "id" | "original" | "opensWithClip" | "window" | "slides" | "pairs"
>;
type Page = ReturnType<typeof comparisonPage> & {
  fieldwork?: Fieldwork | undefined;
  scores?: RankingRows | undefined;
  originalScores?: OriginalScores | undefined;
  featureNames?: string[] | undefined;
  appendixNames?: string[] | undefined;
  evidenceLabels?: Record<string, string> | undefined;
  taskLabels?: Record<string, string> | undefined;
  separateTests?:
    | {
        shared: string;
        other: string;
        extra: string;
        sentence: string;
        linked?: boolean;
      }
    | null
    | undefined;
  timedVersions?: Trial["timedVersions"];
  speedNotes?: readonly string[];
  translatedSpeedNotes?: readonly string[];
  stage2?: {
    media?: Record<string, ComparisonMedia>;
    words: ReturnType<typeof alternativesGuide>;
    original: ReturnType<typeof originalGuide>;
    questions?: ReturnType<
      typeof import("./store-comparison-questions").questionsFor
    >;
    verdict?: string;
    method?: string;
    gridIntro?: string;
    links?: { label: string; href: string }[];
  } | null;
};
const isRich = (page: Page) => page.locale === "en-US" || Boolean(page.stage2);
const pageWords = (page: Page, slug: string) =>
  page.stage2?.words ??
  (page.locale === "en-US" ? alternativesGuide(slug) : undefined);
const reviewMedia = (page: Page, id: string) =>
  page.stage2?.media?.[id] ?? reviewFor(id);
const pageOriginal = (page: Page, slug: string) =>
  page.stage2?.original ?? originalGuide(slug);
const panel =
  "flex flex-col gap-12 md:gap-16 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const title =
  "m-0 text-balance text-[clamp(2rem,4vw,3.75rem)] leading-[1.06] font-medium tracking-[-0.04em] [overflow-wrap:anywhere]";
const intro =
  "m-0 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]";
const body = intro + " max-w-[68ch]";
const link =
  "inline-flex items-center gap-2 text-sm font-medium text-[var(--b-text-primary)] hover:underline underline-offset-4";
const researchLinks =
  "flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium [&_a]:underline! [&_a]:underline-offset-4";

function GuideCards({
  list,
  orders,
  eager = false,
}: {
  list: Comparison[];
  orders: PageOrders;
  eager?: boolean;
}) {
  const path = useStorePath();
  const t = useT();
  const titleFor = useGuideTitle();
  const { locale } = useLocale();
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {list.map((item) => {
        const clip = appClip(item.cover);
        return (
          <FeatureCard
            key={item.slug}
            name={titleFor(item)}
            icon={<GuideIcon guide={item} />}
            action={t("alternatives.compare")}
            image={clip?.poster ?? item.shot.src}
            video={clip}
            dimensions={item.shot}
            eager={eager}
            summary={guideAppNames(item, locale, orders)}
            to={path(item.path)}
          />
        );
      })}
    </div>
  );
}

// A card shows its first Store app, so a guide without one stays in the rows.
const guideGroup = ({ cover }: Comparison) =>
  "href" in cover ? "productivity" : groupForApp(cover);
const canFeature = ({ apps, cover }: Comparison) =>
  apps.length > 0 && isListed(cover.id) && canPromote(cover.id);

function Hub({ page }: { page: Page }) {
  const path = useStorePath();
  const t = useT();
  const featured = alternatives.filter(canFeature).slice(0, 2);

  return (
    <>
      <div className="flex flex-col gap-4">
        <h1 className={title}>{page.title}</h1>
        <p className={intro}>{page.description}</p>
        {page.locale === "en-US" && (
          <div className={researchLinks}>
            <Link to={path(benchmarkIndex.path)}>{benchmarkIndex.title}</Link>
          </div>
        )}
      </div>
      <GuideCards list={featured} orders={page.orders} eager />
      {appGroups.map((group) => {
        const list = alternatives.filter(
          (guide) =>
            !featured.includes(guide) && guideGroup(guide) === group.id,
        );
        // Keep short shelves compact and avoid featuring the same editor twice.
        const cards: Comparison[] = [];
        if (list.length >= 4) {
          for (const entry of list) {
            if (
              canFeature(entry) &&
              !cards.some((card) => card.cover === entry.cover)
            )
              cards.push(entry);
            if (cards.length === 2) break;
          }
        }
        const pair = cards.length === 2 ? cards : [];
        return list.length ? (
          <Shelf key={group.id} title={t(`store.${group.id}`)}>
            {pair.length > 0 && <GuideCards list={pair} orders={page.orders} />}
            <GuideLinks
              list={list.filter((entry) => !pair.includes(entry))}
              orders={page.orders}
            />
          </Shelf>
        ) : null;
      })}
    </>
  );
}

function Differences({
  summary,
  guide,
  options,
  columns,
  rows,
}: {
  summary?: string | undefined;
  guide?: Comparison | undefined;
  options?: Comparison["apps"];
  columns: readonly string[];
  rows: readonly (readonly [string, ...string[]])[];
}) {
  function columnLabel(name: string) {
    const app = options?.find((item) => item.name === name);
    return (
      <>
        {app ? (
          <a
            className="inline-flex items-center gap-2 underline-offset-4 hover:underline"
            href={"#option-" + app.id}
          >
            <EvenIcon src={appIcon(app)} size={24} />
            {name}
            <IconArrowRight size={15} aria-hidden />
          </a>
        ) : guide?.cover.name === name ? (
          <span className="inline-flex items-center gap-2">
            <EvenIcon src={appIcon(guide.cover)} size={24} />
            {name}
          </span>
        ) : guide &&
          (guide.name === name || (summary && name === columns[1])) ? (
          <span className="inline-flex items-center gap-2">
            <EvenIcon src={brandIcon(guide.slug)} size={24} />
            {name}
          </span>
        ) : (
          name
        )}
      </>
    );
  }
  const grid =
    columns.length === 4
      ? "md:grid-cols-[1fr_repeat(4,minmax(0,1.25fr))]"
      : columns.length === 3
        ? "md:grid-cols-[1fr_1.4fr_1.4fr_1.4fr]"
        : "md:grid-cols-[1fr_2fr_2fr]";
  return (
    <details
      id="differences"
      className="group scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-4"
    >
      <summary
        id="differences-heading"
        className="flex cursor-pointer items-center gap-2 list-none text-lg font-medium group-open:mb-4 [&::-webkit-details-marker]:hidden"
      >
        {"Where they differ"}
        <IconChevronDown
          size={16}
          className="group-open:rotate-180"
          aria-hidden
        />
      </summary>
      {summary && (
        <p className={body}>
          <Highlights text={summary} />
        </p>
      )}
      <div
        className={summary ? "mt-7" : undefined}
        role="table"
        aria-labelledby="differences-heading"
      >
        <div
          role="row"
          className={"hidden gap-8 pb-4 font-medium md:grid " + grid}
        >
          <span role="columnheader">
            <span className="sr-only">Feature</span>
          </span>
          {columns.map((name) => (
            <span role="columnheader" key={name}>
              {columnLabel(name)}
            </span>
          ))}
        </div>
        {rows.map(([key, ...cells], rowIndex) => (
          <div
            key={key}
            role="row"
            className={
              "grid gap-3 border-t border-[var(--b-border-subtle)] py-5 md:gap-8 " +
              grid
            }
          >
            <div role="rowheader" className="m-0 text-base font-medium">
              {key}
            </div>
            {cells.map((description, i) => (
              <div
                role="cell"
                key={columns[i]}
                className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]"
              >
                <strong className="font-medium text-[var(--b-text-primary)] md:hidden">
                  {rowIndex === 0 && guide && columns[i]
                    ? columnLabel(columns[i])
                    : columns[i]}
                  {" · "}
                </strong>
                <Highlights text={description} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </details>
  );
}

function ExampleCode({ text }: { text: string }) {
  return (
    <pre
      dir="ltr"
      className="m-0 w-full overflow-auto rounded-lg bg-[var(--b-bg-raised)] p-4 text-sm leading-relaxed whitespace-pre-wrap select-all"
    >
      <code>{text}</code>
    </pre>
  );
}

function ReadingNotes({
  choice,
  locale,
}: {
  choice: Pick<NonNullable<Page["choice"]>, "voices" | "sources">;
  locale?: string;
}) {
  const t = useT();
  const [expanded, setExpanded] = useState(false);
  const localized = Boolean(locale && locale !== "en-US");
  return (
    <section
      id="references"
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {localized ? t("psdFidelity.furtherReading") : sectionCopy.further}
        </h2>
        <button
          type="button"
          aria-controls="guide-references"
          aria-expanded={expanded}
          className={link + " cursor-pointer"}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded
            ? localized
              ? t("psdFidelity.hideSources")
              : "Hide sources"
            : localized
              ? t("psdFidelity.viewSources")
              : "View sources"}
          <IconChevronDown
            size={16}
            aria-hidden
            className={expanded ? "rotate-180" : ""}
          />
        </button>
      </div>
      <div className="mt-5 grid gap-6 md:grid-cols-2">
        {choice.voices.map(({ label, url, body: note }) => (
          <div key={url} className="max-w-prose">
            <a href={url} className={link}>
              {label}
              <IconArrowUpRight size={16} aria-hidden />
            </a>
            <p className="mt-2 mb-0 leading-relaxed text-[var(--b-text-secondary)]">
              {note}
            </p>
          </div>
        ))}
      </div>
      <ul
        id="guide-references"
        hidden={!expanded}
        className="mt-6 mb-0 columns-1 list-none p-0 md:columns-2"
      >
        {choice.sources.map(({ url, label }) => (
          <li key={url} className="mb-2 break-inside-avoid">
            <a href={url} className={link}>
              {label}
              <IconArrowUpRight size={14} aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
const reading: Partial<Record<string, string[]>> = {
  photoshop: ["lightroom", "pixelmator"],
  lightroom: ["photoshop"],
  pixelmator: ["photoshop", "lightroom"],
  figma: ["illustrator", "tldraw"],
  illustrator: ["figma", "photoshop"],
  tldraw: ["miro", "lucidchart"],
  miro: ["tldraw", "lucidchart"],
  lucidchart: ["miro", "tldraw"],
  "google-photos": ["lightroom", "photoshop"],
  capcut: ["premiere-pro", "final-cut-pro"],
  "substance-3d-designer": ["substance-3d-painter", "photoshop"],
  "substance-3d-painter": ["substance-3d-designer", "photoshop"],
  autocad: ["solidworks"],
  solidworks: ["autocad"],
  omnigraffle: ["lucidchart", "miro"],
  word: ["google-docs", "acrobat"],
  acrobat: ["word"],
};

// Describe the action in each English guide's screenshot, not the product pitch.
const heroDescriptions: Partial<Record<string, string>> = {
  opendaw: "A multitrack arrangement with loops aligned to a shared timeline",
  helio: "A piano roll with a musical scale selected beside the notes",
  pdfcraft: "A PDF page with its comments listed in the right sidebar",
  hyperframes: "A title sequence above its timeline and scene controls",
  effectcraft: "A title animation with layers and keyframes on the timeline",
  posthog: "An analytics dashboard with active users, trends and a breakdown",
  memos: "A dated feed of notes with a calendar and tags",
  zen: "Two articles open side by side with a vertical tab list",
  audacity:
    "A narrated episode with a colored track each for the narrator, theme, underscore and closing music",
  soundcraft: "Audio clips arranged across color-coded tracks",
  cadcraft: "A technical drawing with the Properties panel on the right",
  filmcraft: "A captioned launch video above a multitrack timeline",
  opencode: "A coding session showing the files changed to add task due dates",
  zed: "A code file open with the project’s files listed on the right",
  drawdb: "A database diagram with lines linking related columns across tables",
  syncthing: "A shared folder and connected devices with their sync status",
  gridcraft: "A quarterly sales table with column and pie charts",
  univer: "An order spreadsheet with colored status labels",
  rustyfiles: "A project folder with file sizes, types and modification dates",
  mail: "Split tabs, with the optional Priority Inbox mod listing important messages first",
  calendar:
    "A workweek with three suggested times for focused work along the bottom",
  brave: "A video with a summary and key points in the sidebar",
  wordcraft: "A handbook with a heading outline and a formatting ribbon",
  immich: "A photo library with landscape thumbnails grouped by day",
  vectorcraft: "A neon poster with its vector objects in the Layers panel",
  designcraft: "A two-page spread with columns and layout guides",
  lightcraft: "A black-and-white landscape with tone controls",
  clips: "The Copy chapters mod with five chapter titles and start times",
  mermaid: "Diagram source beside a server and database diagram",
  graphviz: "DOT source beside a network of connected places",
  openclaw: "A conversation about choosing a cover photo for a trail guide",
  comfyui:
    "Three connected steps that load, resize and preview a butterfly photo",
  excalidraw: "A flowchart linking sketches, prototypes, feedback and release",
  appflowy: "A Yosemite trip plan with a daily itinerary and a checklist",
  stackedit: "Markdown travel notes beside their formatted preview",
  notecraft:
    "Two Hokusai prints, typed notes and “hang higher” written in red pen on one page",
  openslide: "An operating plan slide with the deck outline and slide settings",
  compositor: "A Riviera travel poster with five layers",
  photocraft: "The Great Wave with a Curves adjustment above the layer list",
  deckcraft: "A text box selected on a NASA slide",
  solidcraft: "A 3D mounting plate with a raised cylinder and two holes",
  materialcraft:
    "A brick material shown as a node graph, texture and rendered cube",
  texturecraft: "A retro television model beside its flat texture layout",
  "super-productivity": "Today’s task list with time estimates and subtasks",
  "code-server": "A code editor with a file explorer and a minimap",
  lapce: "A code completion list open below the current line",
  codeedit: "Two source files open side by side",
  ghostty:
    "A Git log on the left, a list of changed files at the top right and git status below it",
};

const heroMods: Partial<Record<string, { mod: string; alt: string }>> = {
  chatgpt: {
    mod: "open-webui-compare-answers",
    alt: "Open WebUI highlighting changed words between two Llama replies",
  },
  datagrip: {
    mod: "dbeaver-compare-results",
    alt: "DBeaver showing added, removed and changed values across two SQL results",
  },
  gmail: {
    mod: "mail-split-pane",
    alt: "Agent-Native Mail with the inbox on the left and a conversation about a gallery opening on the right",
  },
};

// Captions accompany the English-only editorial screenshots.
const englishCaptions = {
  mailcraft: "This sample inbox can’t send or receive mail.",
};
function heroImage(
  page: Page,
  slug: string,
  app: Comparison["apps"][number],
):
  | { shot: NonNullable<Page["shot"]>; alt: string; caption?: string }
  | undefined {
  if (withoutPictures(app.id)) return;
  if (
    page.locale === "en-US" &&
    slug === "photoshop" &&
    app.id === "compositor"
  ) {
    const review = reviewFor(app.id);
    if (review)
      return review.window && { shot: review.window, alt: review.window.alt };
  }
  const shots = appScreenshots(app);
  const primary = app.id === page.primaryId;
  const shot = primary ? page.shot : shots.at(0);
  if (!shot) return;
  if (page.locale !== "en-US" || page.decision)
    return { shot, alt: primary ? page.imageAlt : app.name };

  if (app.id === "openslide" && slug === "pitch" && shots[2])
    return {
      shot: shots[2],
      alt: "Open Slide presenter view with a timer, next slide and speaker notes",
    };
  const modExample =
    slug === "capcut"
      ? page.reading?.options[app.id]?.illustration
      : heroMods[slug];
  if (modExample) {
    const example = guideIllustration(page, app.id, modExample);
    if (example?.src)
      return {
        shot: {
          src: example.src,
          width: example.width,
          height: example.height,
        },
        alt: example.alt,
        caption:
          app.name + " with the optional " + modName(modExample.mod) + " mod.",
      };
  }
  if (app.id === "filmcraft" && slug === "premiere-pro")
    return {
      shot: {
        src: "/store-preview/workflows/media-filmcraft.webp",
        width: 1600,
        height: 960,
      },
      alt: "FilmCraft showing a timed caption over a screen recording with its subtitle track below",
    };
  if (app.id === "t3")
    return {
      shot: {
        src: "/store-preview/workflows/dev-t3-workspace.webp",
        width: 2200,
        height: 1560,
      },
      alt: "T3 Code showing a terminal with order totals beneath a new chat",
    };
  if (app.id === "dbeaver")
    return {
      shot: {
        src: "/store-preview/workflows/sql-db-after.webp",
        width: 2592,
        height: 1674,
      },
      alt: "DBeaver showing a SQL query and the order count and total sales for each region",
    };
  if (app.id === "mailcraft")
    return {
      shot: {
        src: "/store-preview/workflows/comms-mailcraft-after.webp",
        width: 1280,
        height: 800,
      },
      alt: "MailCraft with a sample meeting update open in the reading pane",
      caption: englishCaptions.mailcraft,
    };
  if (app.id === "stackedit" && slug === "notion")
    return {
      shot: {
        src: "/store-preview/workflows/notes-stack.webp",
        width: 1440,
        height: 900,
      },
      alt: "StackEdit showing a field checklist in Markdown and its formatted preview",
    };
  const description = heroDescriptions[app.id];
  return { shot, alt: description ? app.name + ". " + description : app.name };
}

/** An app’s own link and description, wherever it stands on the page. */
const storeItem = (page: Page, id: string) =>
  page.items.find(({ path }) => path === "/apps/store/" + id + "/");

/** The pictures beside a guide’s heading. A guide can have none. */
function heroWindows({
  apps,
  page,
  slug,
  originalName,
}: {
  apps: Comparison["apps"];
  page: Page;
  slug: string;
  originalName: string;
}): ComponentProps<typeof EditorWindows> {
  const { decision } = page;
  const words = pageWords(page, slug);
  const loop = (app: { id: string }) =>
    words?.apps[app.id]?.keepsWindow ? undefined : appClip(app);
  // An app without a grade leaves the guide's own pictures as they are.
  const graded = words?.outside?.some(({ ungraded }) => !ungraded);
  if (words && (graded || guideData(slug))) {
    const tour = [];
    let pairedOriginal: GuideWindow | undefined;
    for (const app of inPageOrder(
      slug,
      [...apps, ...(words.outside ?? [])],
      page.orders,
    )) {
      const review = reviewMedia(page, app.id);
      const appLoop = loop(app);
      const pair =
        review?.original === slug && !pairedOriginal && !appLoop
          ? review.pairs?.windows
          : undefined;
      if (pair) pairedOriginal = pair[1];
      const opening = pair?.[0] ?? (review && openingWindow(review));
      const copy = Object.hasOwn(words.apps, app.id)
        ? words.apps[app.id]
        : undefined;
      const slides = opening ? undefined : copy?.slides;
      const first = slides?.[0];
      if (!opening && !first) continue;
      const clip = appLoop ?? first?.clip;
      const localizedClip =
        clip && page.locale !== "en-US"
          ? [...(copy?.slides ?? []), ...(review?.slides ?? [])].find(
              (slide) =>
                slide.clip?.src === clip.src || slide.src === clip.poster,
            )
          : undefined;
      const alternate: typeof first =
        tour.length === 0 &&
        first &&
        !clip &&
        !copy?.review?.clip &&
        !words.heroNote &&
        !copy?.keepsWindow
          ? slides.find(
              (slide) =>
                !slide.clip &&
                !slide.credit &&
                !slide.credits &&
                slide.src.split(/[?#]/)[0] !== first.src.split(/[?#]/)[0],
            )
          : undefined;
      tour.push({
        name: app.name,
        icon: appIcon(app),
        clip,
        slide: opening ?? alternate ?? first,
        clipAlt: localizedClip?.clip?.alt ?? localizedClip?.alt,
        caption: opening?.caption ?? alternate?.caption,
      });
    }
    const originalSlide =
      pairedOriginal ??
      pageOriginal(page, slug)?.window ??
      words.original.slides?.[0];
    tour.push({
      name: originalName,
      icon: brandIcon(slug),
      clip: originalSlide?.clip,
      slide: originalSlide,
      clipAlt: originalSlide?.clip?.alt,
      caption: undefined,
    });
    return {
      note: words.heroNote,
      windows: tour.flatMap(({ slide, caption, clipAlt, ...item }) =>
        slide
          ? [
              {
                ...item,
                // A caption describes the still, so a clip leaves it out.
                caption: item.clip ? undefined : caption,
                creditsClip: item.clip && needsCredit(item.clip.src),
                shot: { width: 1600, height: 1000, ...slide },
                alt:
                  page.locale === "en-US"
                    ? (item.clip?.alt ?? slide.alt)
                    : (clipAlt ?? slide.alt),
              },
            ]
          : [],
      ),
    };
  }

  const windows = apps
    .flatMap((app) => {
      const image = heroImage(page, slug, app);
      if (!image) return [];
      // A caption describes its own picture, so that picture stays.
      const clip = image.caption ? undefined : loop(app);
      return [
        {
          name: app.name,
          icon: appIcon(app),
          ...image,
          ...(clip && {
            clip,
            creditsClip: needsCredit(clip.src),
            alt: page.locale === "en-US" ? clip.alt : app.name,
          }),
        },
      ];
    })
    .slice(0, 4);
  if (decision) {
    windows.push({
      name: decision.reference.name,
      icon: brandIcon(slug),
      shot: decision.editor,
      alt: decision.editor.alt,
    });
  }
  const reference =
    page.locale === "en-US" && sharedEntry(publisherScreens, slug);
  if (!decision && reference && reference.width && reference.height) {
    windows.push({
      name: reference.app,
      icon: brandIcon(slug),
      shot: {
        src: reference.src,
        width: reference.width,
        height: reference.height,
      },
      alt: reference.alt,
    });
  }
  return { windows, note: words?.heroNote };
}

export function guideScreens(
  guide: Comparison,
  apps: Comparison["apps"],
  page: Page,
) {
  const captures = new Map<
    string,
    { src: string; alt: string; caption?: string | undefined }[]
  >();
  const { decision } = page;
  const primary = apps.find(({ id }) => id === page.primaryId);
  const highlight = page.tasks.find(({ mod }) => mod.id === decision?.mod)?.mod;
  const roster =
    page.fieldwork?.grid?.apps ??
    groupReport(guide.slug)?.apps ??
    featureReport(guide.slug)?.apps ??
    [];
  const displayName = (name: string) =>
    roster.find(
      (product) =>
        name === product + " Browser" ||
        name === product.replace(/^VS /, "Visual Studio ") ||
        name === "Adobe " + product ||
        name === "Microsoft " + product ||
        name === product.replace(/^Microsoft /, "") + " for the web",
    ) ?? name;
  if (decision && primary) {
    const image =
      highlight && (modDetail(highlight)?.screenshot ?? modImage(highlight));
    const posterFirst = guide.slug === "photoshop";
    captures.set(primary.name, [
      ...(posterFirst ? [decision.detail] : []),
      ...(page.shot ? [{ src: page.shot.src, alt: decision.alt }] : []),
      ...(posterFirst ? [] : [decision.detail]),
      ...(!posterFirst && image
        ? [{ src: image, alt: decision.modAlt, caption: decision.example }]
        : []),
    ]);
    captures.set(decision.reference.name, [
      ...(posterFirst ? [decision.originalDetail] : []),
      decision.editor,
      ...(posterFirst ? [] : [decision.originalDetail, decision.reference]),
    ]);
  }
  const publisher = sharedEntry(publisherScreens, guide.slug);
  const reference = sharedEntry(interfaceReferences, guide.slug);
  if (publisher)
    captures.set(publisher.app, [
      {
        src: publisher.src,
        alt: publisher.alt,
        caption: publisher.caption,
      },
    ]);
  const trials = [
    page.fieldwork?.trial,
    ...(page.fieldwork?.additionalTrials ?? []),
  ];
  for (const shot of trials.flatMap((trial) => trial?.images ?? [])) {
    if (guide.slug === "claude-code") continue;
    if (!shot.app || shot.app === "PDF output") continue;
    const name = displayName(shot.app);
    if (roster.length && !roster.includes(name)) continue;
    const slides = captures.get(name) ?? [];
    if (slides.some((item) => item.src === shot.src)) continue;
    slides.push({ src: shot.src, alt: shot.alt, caption: shot.caption });
    captures.set(name, slides);
  }
  if (guide.slug === "figma" && isRich(page))
    captures.set("OpenPencil", [...openPencilSlides]);
  for (const app of apps) {
    if (decision && app === primary) continue;
    const name = displayName(app.name);
    if (roster.length && !roster.includes(name)) continue;
    const slides = captures.get(name) ?? [];
    if (guide.slug === "photoshop" && app.id === "compositor") {
      captures.set(name, compositorSlides);
      continue;
    }
    const shot = appScreenshots(app).at(0);
    const copy = listingCopies[app.id];
    if (
      shot &&
      !slides.some(
        ({ src }) => src === shot.src || (copy && src.endsWith("/" + copy)),
      )
    ) {
      const description =
        heroDescriptions[app.id] ??
        page.reading?.options[app.id]?.fit ??
        page.items.find((item) => item.name === app.name)?.description ??
        app.name;
      slides.push({ src: shot.src, alt: app.name + " · " + description });
    }
    if (slides.length) captures.set(name, slides);
  }
  return {
    captures,
    roster,
    displayName,
    primary,
    highlight,
    reference,
    decision,
  };
}
// i18n-ignore: English comparison guides.
const sectionCopy = {
  unique: "What’s unique about ",
  good: "The good",
  bad: "The bad",
  further: "Further reading",
};

function Grades({
  product,
  shown,
}: {
  product: GradedProduct;
  shown: boolean[];
}) {
  const t = useT();
  const grades = [0, 4, 2].flatMap((i) => {
    const column = gradeColumns.at(i + 1);
    const value = product.cells[i]?.value;
    return column !== undefined && shown[i + 1] && value != null
      ? [[column, value] as const]
      : [];
  });
  if (!grades.length) return null;
  return (
    <dl className="m-0 flex flex-wrap gap-x-6 gap-y-3 text-sm">
      {grades.map(([label, value]) => (
        <div key={label} className="flex items-center gap-2">
          <dt className="text-[var(--b-text-secondary)]">
            {t(columnTextKeys[label] ?? label)}
          </dt>
          <dd className="m-0">
            <Grade value={value} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** The original's own section, when there is something to show in it. */
function originalSection(
  guide: Comparison,
  page: Page,
  { captures, decision, displayName }: ReturnType<typeof guideScreens>,
) {
  if (!isRich(page)) return [];
  const text = pageWords(page, guide.slug)?.original;
  const pair = Object.values(page.stage2?.media ?? {}).find(
    (review) => review.original === guide.slug && review.pairs,
  )?.pairs;
  const slides =
    text?.slides ??
    captures.get(displayName(guide.name)) ??
    (decision && captures.get(decision.reference.name)) ??
    (pair ? [pair.slides[1], pair.windows[1]] : []);
  return text ||
    slides.length > 0 ||
    feedbackFor(page.fieldwork, guide.name, displayName(guide.name))
    ? [
        {
          id: "original",
          name: guide.name,
          app: undefined,
          outside: undefined,
          text,
          slides,
        },
      ]
    : [];
}

const actionLinks =
  "flex min-w-0 flex-wrap items-center gap-x-5 gap-y-3 empty:hidden";

/** Fallback picture column: sticks only while its measured height fits. */
function StickyMedia({ children }: { children: ReactNode }) {
  const { ref, fits } = useMeasuredFit<HTMLDivElement>();
  return (
    <div
      ref={ref}
      className={
        "min-w-0 lg:self-start" + (fits ? " lg:sticky lg:top-[130px]" : "")
      }
    >
      {children}
    </div>
  );
}

/** One section per product, the original last: people come for the alternatives. */
function AppSections({
  files,
  openings,
  guide,
  apps,
  page,
  screens,
  grades,
  grid,
}: {
  guide: Comparison;
  apps: Comparison["apps"];
  page: Page;
  openings: ComponentProps<typeof EditorWindows>["windows"];
  screens: ReturnType<typeof guideScreens>;
  files: boolean;
  grades: GradedProduct[];
  grid: FeatureGrid | undefined;
}) {
  const { shown } = gradeCoverage(grades);
  const path = useStorePath();
  const t = useT();
  const english = page.locale === "en-US";
  const words = pageWords(page, guide.slug);
  const { captures, displayName, highlight, reference, decision } = screens;
  const sections = [
    ...inPageOrder(
      guide.slug,
      [
        ...apps.map((app) => ({ id: app.id, app, outside: undefined })),
        ...(words?.outside ?? []).map((outside) => ({
          id: outside.id,
          app: undefined,
          outside,
        })),
      ],
      page.orders,
    ).map(({ id, app, outside }) => ({
      id,
      name: app?.name ?? outside?.name ?? "",
      app,
      outside,
      text: words?.apps[id],
      slides: isRich(page)
        ? (words?.apps[id]?.slides ??
          reviewMedia(page, id)?.slides ??
          (app && !withoutPictures(id)
            ? captures.get(displayName(app.name))
            : undefined) ??
          [])
        : [],
    })),
    ...originalSection(guide, page, screens),
  ];
  const pictures = isRich(page)
    ? studyPictures(guide.slug, sections, pageOriginal(page, guide.slug)).placed
    : undefined;
  const products = sections.map((section) => ({
    ...section,
    slides: withStudyPictures(section.slides, pictures?.get(section.id)),
    reports: section.outside?.ungraded
      ? undefined
      : feedbackFor(page.fieldwork, section.name, displayName(section.name)),
  }));
  const firstFeedback = products.find(({ reports }) => reports)?.name;
  const quoteColumn = products.every(
    ({ text, reports }) =>
      text?.review || !reports || hasFeedbackQuotes(reports),
  );
  const { trial, additionalTrials = [] } = page.fieldwork ?? {};
  const trials = [...(trial ? [trial] : []), ...additionalTrials];
  return (
    <section id="interface" className="scroll-mt-32 space-y-10">
      <h2 className="sr-only">{t("section.interface")}</h2>
      {products.map((product) => {
        const { id, name, app, outside, text, slides } = product;
        const opening = openings.find(
          (entry) => displayName(entry.name) === displayName(name),
        );
        const shownAbove = opening?.clip ?? opening?.shot;
        const listed = app ?? outside;
        const item = app && storeItem(page, app.id);
        if (app && !item)
          throw new Error("Missing comparison item for " + app.id);
        const found = english ? reviewFor(id) : undefined;
        const review = found?.original === guide.slug ? found : undefined;
        const edition = app ?? (outside && storeEdition(outside));
        const about =
          review?.path ??
          (item
            ? path(item.path)
            : edition && path("/apps/store/" + edition.id + "/"));
        const { reports } = product;
        const option = app && page.reading?.options[app.id];
        const graded = grades.find((entry) => entry.id === id);
        const shots =
          app && !english && !slides.length && !withoutPictures(app.id)
            ? appScreenshots(app)
            : [];
        const shot = shots.at(1) ?? (apps.length > 1 ? shots.at(0) : undefined);
        const gallery =
          shot?.src === "/store-preview/apps/comfyui-butterfly-2.webp"
            ? [
                {
                  ...shot,
                  alt: t("store.comfyResizeAlt"),
                  caption: t("store.comfyResizeCaption"),
                },
              ]
            : slides;
        const illustration =
          app &&
          shot &&
          (guideIllustration(page, app.id) ?? {
            ...shot,
            alt: screenshotAlt(shot.src, t) ?? app.name,
          });
        const notes = text
          ? ([
              [sectionCopy.unique + name, text.unique],
              [
                english ? sectionCopy.good : t("gradePreview.theGood"),
                text.good,
              ],
              [english ? sectionCopy.bad : t("gradePreview.theBad"), text.bad],
            ] as const)
          : [];
        const label = (
          <>
            {listed ? (
              <EvenIcon src={appIcon(listed)} size={36} />
            ) : (
              <EvenIcon src={brandIcon(guide.slug)} size={36} />
            )}
            {name}
          </>
        );
        const own = id === "original" ? grades[0] : graded;
        const interfaceLink =
          english && id === "original"
            ? pageOriginal(page, guide.slug)?.interfaceLink
            : undefined;
        const get = edition &&
          !(english && englishTextExplainsPause(edition.id)) && (
            <StoreActions guide type="app" id={edition.id} link />
          );
        const actions = (
          <>
            <div className={actionLinks}>
              {found && (
                <Link
                  data-an-prefetch="viewport"
                  to={found.path}
                  className={buttonClassName({
                    variant: "secondary",
                    className: "max-w-full whitespace-normal! text-start",
                  })}
                >
                  {reviewLinkLabel(name)}
                  <IconArrowRight size={16} aria-hidden />
                </Link>
              )}
              {found && get}
              {item && !found && !text?.review && (
                <Link className={link} to={path(item.path)}>
                  {t("store.modDetail.about", { app: name })}
                  <IconArrowRight size={15} aria-hidden />
                </Link>
              )}
              {english && highlight && app?.id === highlight.app && (
                <Link className={link} to={modHref(path, highlight)}>
                  {modName(highlight.id)} mod
                  <IconArrowRight size={16} aria-hidden />
                </Link>
              )}
              {!listed && decision && (
                <a href={decision.reference.url} className={link}>
                  {decision.reference.label}
                  <IconArrowUpRight size={16} aria-hidden />
                </a>
              )}
              {!listed && reference && (
                <a href={reference} className={link}>
                  {article.view + guide.name + article.workspace}
                  <IconArrowUpRight size={15} aria-hidden />
                </a>
              )}
            </div>
            <div className={actionLinks}>
              {!found && get}
              {outside && (
                <a href={outside.href} className={link}>
                  {outside.action}
                  <IconArrowUpRight size={16} aria-hidden />
                </a>
              )}
              {text?.review?.link && (
                <a
                  href={localizeStoreHref(text.review.link[1], page.locale)}
                  className={link}
                >
                  {text.review.link[0]}
                  <IconArrowUpRight size={16} aria-hidden />
                </a>
              )}
            </div>
          </>
        );
        const gradeRow = graded && <Grades product={graded} shown={shown} />;
        return (
          <section
            key={id}
            id={"option-" + id}
            className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
          >
            <h3 className="m-0 text-2xl font-medium tracking-tight">
              {about ? (
                <Link
                  data-an-prefetch="viewport"
                  to={about}
                  className="inline-flex items-center gap-3 underline-offset-4 hover:underline"
                >
                  {label}
                </Link>
              ) : outside ? (
                <a
                  href={outside.href}
                  className="inline-flex items-center gap-3 underline-offset-4 hover:underline"
                >
                  {label}
                </a>
              ) : (
                <span className="inline-flex items-center gap-3">{label}</span>
              )}
            </h3>
            {text?.intro && !text.review && (
              <p className={body + " mt-3 mb-0"}>
                <Highlights text={text.intro} />
              </p>
            )}
            {interfaceLink && (
              <a href={interfaceLink.href} className={link}>
                {interfaceLink.text}
                <IconArrowUpRight size={15} aria-hidden />
              </a>
            )}
            {name === firstFeedback && (
              <span id="reports" className="block scroll-mt-32" />
            )}
            {text?.review ? (
              <AppReview
                text={{ ...text.review, intro: text.intro }}
                slides={gallery}
                shownAbove={shownAbove}
                grades={
                  own && (
                    <PreviewGrades
                      filesLive={files}
                      product={own}
                      products={grades}
                      grid={grid}
                      trials={trials}
                      reports={reports}
                      results={page.scores}
                      taskLabels={{
                        ...page.taskLabels,
                        ...pageOriginal(page, guide.slug)?.performance
                          ?.shortLabels,
                      }}
                    />
                  )
                }
                feedback={reports && <FeedbackBar reports={reports} />}
                feedbackId={"reports-" + id}
                actions={actions}
              />
            ) : (
              <div
                className={
                  slides.length > 0 || shot
                    ? "mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
                    : "mt-4"
                }
              >
                <div className="flex min-w-0 max-w-prose flex-col items-start gap-5">
                  {notes.map(
                    ([heading, copy]) =>
                      copy && (
                        <div key={heading}>
                          <h4 className="m-0 mb-1 text-base font-medium">
                            {heading}
                          </h4>
                          <p className={body}>
                            <Highlights text={copy} />
                          </p>
                        </div>
                      ),
                  )}
                  {!text && item && (
                    <>
                      {option ? (
                        <p className={body}>
                          <Highlights text={option.detail} />
                        </p>
                      ) : item.features ? (
                        <ul className="m-0 grid gap-x-6 gap-y-1 ps-4 text-[var(--b-text-secondary)] sm:grid-cols-2">
                          {item.features.map((feature) => (
                            <li key={feature} className="list-disc">
                              <Highlights text={feature} />
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className={body}>
                          <Highlights text={item.description} />
                        </p>
                      )}
                    </>
                  )}
                  {option?.example && <ExampleCode text={option.example} />}
                  {gradeRow}
                  <div className="flex w-full flex-wrap items-center justify-between gap-x-5 gap-y-3">
                    {actions}
                  </div>
                </div>
                {gallery.length > 0 ? (
                  <StickyMedia>
                    <InterfaceGallery
                      slides={gallery}
                      shownAbove={shownAbove}
                      largeThumbs
                    />
                  </StickyMedia>
                ) : (
                  illustration && (
                    <StickyMedia>
                      <StoreScreenshot
                        {...illustration}
                        hero={false}
                        className="block h-auto w-full rounded-xl border border-[var(--b-border-subtle)]"
                      />
                      {illustration.src && pictureCredit(illustration.src) && (
                        <p className={"mt-3 mb-0 " + creditText}>
                          <PictureCredit src={illustration.src} />
                        </p>
                      )}
                    </StickyMedia>
                  )
                )}
              </div>
            )}
            {reports && !text?.review && (
              <div className="mt-8">
                <UserFeedback
                  id={"reports-" + id}
                  name={name}
                  reports={reports}
                  quoteColumn={quoteColumn}
                  level="h4"
                />
              </div>
            )}
          </section>
        );
      })}
    </section>
  );
}

function Guide({ guide, page }: { guide: Comparison; page: Page }) {
  const path = useStorePath();
  const t = useT();
  const { decision } = page;

  const apps = orderedApps(guide, page.locale, page.orders);
  const primary = apps.find(({ id }) => id === page.primaryId);
  const screens = guideScreens(guide, apps, page);
  const hero = heroWindows({
    slug: guide.slug,
    originalName: screens.displayName(guide.name),
    apps,
    page,
  });
  const single = apps.length === 1;
  const original = pageOriginal(page, guide.slug);
  const additional = page.fieldwork?.additionalTrials ?? [];
  const extra = additional.at(0);
  const hasPrimary = hasGuideTimings(page.fieldwork?.trial);
  const extras = hasPrimary ? additional : additional.slice(1);
  if (apps.length > 0 && !primary)
    throw new Error("Missing comparison items for " + guide.slug);
  const readingNotes = page.choice ?? page.readingNotes;
  const verdict =
    page.stage2?.verdict ??
    page.reading?.takeaway ??
    (page.locale === "en-US"
      ? recommendationFor(guide.slug)
      : guide.slug === "photoshop"
        ? t("psdFidelity.photoshopVerdict")
        : undefined);
  const group = page.locale === "en-US" && groupReport(guide.slug);
  const desktopEditors = Boolean(group && guide.slug === "vs-code");
  const performanceLive =
    desktopEditors || hasPrimary || hasGuideTimings(extra);
  const english = isRich(page);
  // Only the workflow layout renders extra trials as separate fragment targets.
  const scores = (page.scores ?? []).map((row) => {
    if (
      row.performanceHref ||
      row.performance === null ||
      (original?.performance && english && page.fieldwork?.trial)
    )
      return row;
    const main = hasPrimary ? page.fieldwork?.trial : extra;
    if (main?.runs.some((run) => run.app === row.app)) return row;
    const index = extras.findIndex(
      (trial) =>
        hasGuideTimings(trial) && trial.runs.some((run) => run.app === row.app),
    );
    return index < 0
      ? row
      : { ...row, performanceHref: "#performance-" + (index + 2) };
  });
  const words = pageWords(page, guide.slug);
  const psds = (Boolean(decision) || english) && guide.slug === "photoshop";
  const sharing = psds ? undefined : words?.compatibility;
  const files = Boolean(psds || sharing);
  const switching = english
    ? switchingFor(guide.slug, apps, sharing)
    : undefined;
  const graded = originalGrades(
    guide.name,
    screens.displayName(guide.name),
    brandIcon(guide.slug),
    page.originalScores,
    "reports-original",
    originalSection(guide, page, screens).length > 0
      ? "#option-original"
      : undefined,
  );
  const ranked = inPageOrder(
    guide.slug,
    [...apps, ...((words ?? alternativesGuide(guide.slug))?.outside ?? [])],
    page.orders,
  );
  const firstWindow = hero.windows.at(0);
  const compareFirst =
    single &&
    primary &&
    (ranked[0]?.id !== primary.id ||
      (firstWindow && firstWindow.name !== primary.name));
  const options = ranked.map((app) =>
    appGrades(
      app,
      screens.displayName(app.name),
      scores.find(({ id }) => id === app.id),
      page.fieldwork,
      "reports-" + app.id,
      english || apps.some((item) => item.id === app.id)
        ? "#option-" + app.id
        : undefined,
    ),
  );
  // The tables keep the original first, to compare against.
  const products = [graded, ...options];
  const titleFor = useGuideTitle();
  const [modHost, setModHost] = useState("");
  const rawScoreGrid = page.fieldwork?.grid ?? featureReport(guide.slug);
  const scoreGrid =
    rawScoreGrid && page.featureNames
      ? {
          ...rawScoreGrid,
          rows: rawScoreGrid.rows.map((row, i) => ({
            ...row,
            name: page.featureNames?.[i] ?? row.name,
          })),
        }
      : rawScoreGrid;
  // An app outside the feature table can still have a price, releases and options.
  const named = [
    ...(scoreGrid?.apps ?? []),
    ...products.flatMap(({ id, name }) =>
      id &&
      !scores.some((row) => row.id === id) &&
      !scoreGrid?.apps.includes(name)
        ? [name]
        : [],
    ),
  ];
  // A release history leads to a grade, so an app we don’t grade has none here.
  const hasCustomization = named.some((name) => customizationOptions[name]);
  const released = named.filter(
    (name) => !ungradedApps(guide.slug).some((app) => app.name === name),
  );
  const desktop = sharedEntry(desktopSuites, guide.slug);
  const modTasks = page.tasks;
  const modApps = apps.filter((app) =>
    modTasks.some(({ mod }) => mod.app === app.id),
  );
  const tabbed = modApps.length > 1;
  // The page's recommended app opens first, even when another app is listed first.
  const activeHost =
    modApps.find((app) => app.id === modHost) ??
    modApps.find((app) => app.id === page.primaryId) ??
    modApps[0];
  const neighbors = reading[guide.slug];
  const related = alternatives
    .filter(
      (entry) =>
        entry !== guide &&
        (neighbors
          ? neighbors.includes(entry.slug)
          : guideGroup(entry) === guideGroup(guide)) &&
        entry.apps.every((app) => canPromote(app.id)),
    )
    .slice(0, 3);
  return (
    <>
      <div className={heroGrid(hero.windows.length)}>
        <div className={heroText(hero.windows.length)}>
          <EvenIcon src={brandIcon(guide.slug)} size={52} />
          <h1 className={title}>{page.title}</h1>
          <p className={intro}>
            <Highlights
              text={
                words?.lead ??
                page.choice?.lead ??
                page.reading?.lead ??
                page.description
              }
            />
          </p>
          {compareFirst ? (
            <a className={link + " self-start"} href="#interface">
              {t("alternatives.compareApps")}
            </a>
          ) : (
            single &&
            primary &&
            !isPaused(primary.id) && (
              <div className="flex flex-wrap items-center gap-5 self-start">
                <StoreActions guide type="app" id={primary.id} />
                {page.locale === "en-US" && primary.source && (
                  <a className={sourceLink} href={primary.source}>
                    {article.sourceCode}
                    <IconArrowUpRight size={16} aria-hidden />
                  </a>
                )}
              </div>
            )
          )}
        </div>
        {hero.windows.length > 0 && (
          <EditorWindows key={guide.slug} {...hero} />
        )}
      </div>
      {scores.length === 0 && words?.quickTake && (
        <QuickTake text={words.quickTake} />
      )}
      {scores.length > 0 && (
        <GradeTable
          quickTake={words?.quickTake}
          products={products}
          {...(page.featureNames ? { matrixLive: true } : {})}
          performanceLive={performanceLive}
          filesLive={files}
          notice={
            page.separateTests
              ? page.locale === "en-US"
                ? page.separateTests.sentence
                : t(
                    page.separateTests.linked
                      ? "speed.linkedTests"
                      : "speed.separateTests",
                    {
                      shared: page.separateTests.shared,
                      other: page.separateTests.other,
                      extra: page.separateTests.extra,
                    },
                  )
              : undefined
          }
          notes={[
            page.locale === "en-US"
              ? undefined
              : page.fieldwork?.trial?.pairedGradeNotice,
            ...(page.timedVersions ?? []).flatMap(({ others, ...version }) => {
              if (!others) return [t("speed.timedVersion", version)];
              if (page.locale === "en-US") return [];
              return [t("speed.timedMacDocs", version)];
            }),
            ...(page.translatedSpeedNotes ?? []),
            ...(page.speedNotes ?? []).map((key) => t(key)),
          ].filter((note) => typeof note === "string")}
        />
      )}
      {(english || scores.length > 0) && (
        <SectionNav
          apps={[...options, graded]}
          sections={
            english
              ? {
                  interface: true,
                  scoring: scores.length > 0,
                  matrix: page.locale === "en-US" || Boolean(page.featureNames),
                  recommendation: Boolean(verdict),
                  "file-compatibility": files,
                  performance: performanceLive,
                  prices: true,
                  development: Boolean(scoreGrid) && released.some(development),
                  customization: hasCustomization,
                  "editor-mods": modApps.length > 0,
                }
              : {
                  interface: true,
                  scoring: scores.length > 0,
                  matrix: Boolean(page.featureNames),
                  "file-compatibility": files,
                  performance: false,
                  prices: Boolean(scoreGrid),
                  development: false,
                  customization: Boolean(scoreGrid) && hasCustomization,
                  "editor-mods": false,
                  recommendation: Boolean(verdict),
                  questions: false,
                }
          }
        />
      )}
      <AppSections
        files={files}
        openings={hero.windows}
        guide={guide}
        apps={apps}
        page={page}
        screens={screens}
        grades={scores.length ? products : []}
        grid={scoreGrid}
      />
      {page.locale === "en-US" ? (
        <FeatureReport
          slug={guide.slug}
          guide={guide}
          {...(scores.length === 1 && scores[0]
            ? { score: guideScore(scores[0]).values[0] ?? null }
            : {})}
          {...(page.fieldwork?.grid ? { grid: page.fieldwork.grid } : {})}
        />
      ) : (
        page.featureNames && (
          <FeatureReport
            slug={guide.slug}
            guide={guide}
            resolvedNames={page.featureNames}
            appendixNames={page.appendixNames}
            {...(page.fieldwork?.grid ? { grid: page.fieldwork.grid } : {})}
          />
        )
      )}
      {!original && page.choice && (
        <Differences
          guide={guide}
          summary={decision?.summary}
          columns={page.choice.columns}
          rows={page.choice.rows}
        />
      )}
      {page.reading?.comparison && !page.choice && (
        <Differences
          guide={guide}
          {...(!single ? { options: apps } : {})}
          {...page.reading.comparison}
        />
      )}
      {psds && <PsdFidelity switching={switching} />}
      {sharing && (
        <FileCompatibility {...sharing} switching={switching}>
          {desktopEditors && <ExtensionCatalog />}
        </FileCompatibility>
      )}
      {decision && guide.slug === "figma" && <DesignSamples />}
      {page.locale === "en-US" && guide.slug === "miro" && <BoardSamples />}
      {page.locale === "en-US" &&
        !decision &&
        !guideData(guide.slug) &&
        comparisonTrial(guide.slug) && (
          <details className="group scroll-mt-32" id="sample-files">
            <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
              {article.samples}
              <IconChevronDown
                size={16}
                aria-hidden
                className="transition-transform group-open:rotate-180"
              />
            </summary>
            <StoreTrial slug={guide.slug} />
          </details>
        )}
      {desktopEditors && <EditorTiming />}
      {original?.performance && english && page.fieldwork?.trial ? (
        <EditorPerformance
          trial={page.fieldwork.trial}
          extras={page.fieldwork.additionalTrials ?? []}
          slug={original.slug}
          text={original.performance}
          summary={original.performance.summary}
          taskLabels={page.taskLabels}
        />
      ) : (
        <>
          {page.fieldwork?.trial && (
            <WorkflowTrial
              taskLabels={page.taskLabels}
              trial={page.fieldwork.trial}
              names={primaryTimingNames(page.fieldwork)}
              score={
                scores.length === 1 ? (scores[0]?.performance ?? null) : null
              }
              range={
                scores.length === 1 ? scores[0]?.performanceRange : undefined
              }
            />
          )}
          {extra && !hasPrimary && (
            <WorkflowTrial
              taskLabels={page.taskLabels}
              trial={extra}
              names={extra.runs.map((r) => r.app)}
            />
          )}
          {extras.map((trial, index) =>
            hasGuideTimings(trial) ? (
              <details key={trial.source} className="group/extra min-w-0">
                <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-[var(--b-border-default)] px-4 py-3 text-center text-sm font-medium hover:bg-white/5 [&::-webkit-details-marker]:hidden">
                  {t("guideSections.moreTasks")} · {trial.runs[0]?.tasks.length}{" "}
                  · {trial.runs.map((r) => r.app).join(" vs. ")}
                  <IconChevronDown
                    size={17}
                    aria-hidden
                    className="group-open/extra:rotate-180"
                  />
                </summary>
                <WorkflowTrial
                  taskLabels={page.taskLabels}
                  id={"performance-" + (index + 2)}
                  trial={trial}
                  names={trial.runs.map((r) => r.app)}
                />
              </details>
            ) : (
              <WorkflowTrial
                taskLabels={page.taskLabels}
                key={trial.source}
                trial={trial}
                names={[]}
              />
            ),
          )}
        </>
      )}
      {group && guide.slug === "miro" && !guideData(guide.slug) && (
        <DiagramTiming />
      )}
      {page.locale !== "en-US" &&
        !group &&
        !page.choice &&
        !page.reading?.comparison &&
        apps.length > 1 && (
          <section>
            <h2 className="mb-5 text-2xl font-medium tracking-tight">
              {page.hub}
            </h2>
            <div
              className={
                apps.length === 3
                  ? "grid gap-x-8 md:grid-cols-3"
                  : "grid gap-x-8 sm:grid-cols-2"
              }
            >
              {apps.map((app) => (
                <a
                  key={app.id}
                  href={"#option-" + app.id}
                  className="group flex gap-4 border-t border-[var(--b-border-subtle)] py-5 no-underline hover:no-underline"
                >
                  <EvenIcon src={appIcon(app)} size={36} />
                  <span className="min-w-0">
                    <span className="block font-medium text-[var(--b-text-primary)] group-hover:underline underline-offset-4">
                      {app.name} ↓
                    </span>
                    <span className="mt-1 block leading-relaxed text-[var(--b-text-secondary)]">
                      {storeItem(page, app.id)?.description}
                    </span>
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}
      {scoreGrid && (
        <Prices
          names={named.filter(
            (name) => scoreGrid.apps.includes(name) || prices[name],
          )}
          plans={original?.plans}
        />
      )}
      {english && desktop && scoreGrid && (
        <section className="border-t border-[var(--b-border-subtle)] pt-8">
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            {article.desktop}
          </h2>
          <p className="text-[var(--b-text-secondary)]">{article.suiteScope}</p>
          <div className="grid gap-5 md:grid-cols-3">
            {desktop.map((item) => (
              <div key={item.name}>
                <h3 className="mt-0 mb-2 text-lg font-medium">
                  <a href={item.url} className="underline underline-offset-4">
                    {item.name}
                  </a>
                </h3>
                <p className="my-2 leading-relaxed text-[var(--b-text-secondary)]">
                  {item.note}
                </p>
                <a
                  href={item.source}
                  className="text-sm underline underline-offset-4"
                >
                  {t("guideSections.publisherImage")}
                </a>
              </div>
            ))}
          </div>
        </section>
      )}
      {english && scoreGrid && released.some(development) && (
        <Development names={released} reasons={developmentReasons(products)} />
      )}
      {scoreGrid && hasCustomization && (
        <Customization
          names={named}
          modLinks={
            new Map(
              modApps.map((app) => [
                screens.displayName(app.name),
                { href: "#editor-mods", onClick: () => setModHost(app.id) },
              ]),
            )
          }
        />
      )}
      {modApps.map((app) => {
        if (tabbed && app !== activeHost) return null;
        const tasks = modTasks.filter(({ mod }) => mod.app === app.id);
        const promos = tasks.filter((t) => modImage(t.mod)).slice(0, 2);
        const compact = tasks.filter((t) => !promos.includes(t));
        const summaries = Object.fromEntries(
          tasks.map((task) => [task.mod.id, task.summary]),
        );
        const prompt = app === primary && page.choice?.prompt;
        return tasks.length ? (
          <Shelf
            key={tabbed ? "editor-shelf" : app.id}
            headingId={app === activeHost ? "editor-mods" : undefined}
            title={
              page.locale === "en-US"
                ? "Mods for " + app.name
                : app.name + " · " + t("guides.mods")
            }
            action={
              page.choice && (
                <Link
                  className={link}
                  to={path(modsHub.path, "?app=" + app.id)}
                >
                  {t("store.seeAllMods")}
                  <IconArrowRight size={16} aria-hidden />
                </Link>
              )
            }
          >
            {tabbed && (
              <div
                role="group"
                aria-label={
                  page.locale === "en-US"
                    ? article.editorMods
                    : t("section.editorMods")
                }
                className="flex flex-wrap gap-2 border-b border-[var(--b-border-subtle)] pb-4"
              >
                {modApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    aria-pressed={app === activeHost}
                    onClick={() => setModHost(app.id)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--b-radius)] border border-[var(--b-border-default)] px-3 py-2 text-sm text-[var(--b-text-secondary)] aria-pressed:border-[var(--b-text-primary)] aria-pressed:text-[var(--b-text-primary)]"
                  >
                    <EvenIcon src={appIcon(app)} size={22} />
                    {app.name}
                  </button>
                ))}
              </div>
            )}
            {page.locale === "en-US" && (
              <p className="m-0 max-w-[88ch] leading-relaxed text-[var(--b-text-secondary)]">
                <Highlights text={modIntro(app.id, app.name)} />{" "}
                <Link
                  className="text-[var(--b-text-primary)] underline! underline-offset-4"
                  to={path(modGuide.about.path) + modGuide.about.hash}
                >
                  {modGuide.name}
                </Link>
                {decision && prompt && (
                  <>
                    {" "}
                    {modGuide.example}{" "}
                    <span className="select-all text-[var(--b-text-primary)]">
                      “{prompt}”
                    </span>
                  </>
                )}
              </p>
            )}
            <AppModList
              list={tasks.map((task) => task.mod)}
              summaries={summaries}
              few={
                <ModCards
                  large={promos.map((task) => task.mod)}
                  small={compact.map((task) => task.mod)}
                  summaries={summaries}
                />
              }
            />
            {!decision && prompt && (
              <div className="max-w-[72ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
                <p className="m-0">{modGuide.example}</p>
                <blockquote className="mt-2 mb-0 select-all border-s-2 border-[var(--b-border-default)] ps-4 text-[var(--b-text-primary)]">
                  “{prompt}”
                </blockquote>
              </div>
            )}
            <MakeModAction appId={app.id} />
          </Shelf>
        ) : null;
      })}
      {english && original && original.choices.length > 0 && (
        <Shelf title={t("store.otherAlternatives", { product: guide.name })}>
          <p className={body}>{reviewCopy.outside}</p>
          <ul className="m-0 list-none space-y-2 p-0">
            {original.choices.map((choice) => {
              const details = choiceDetails(choice);
              return (
                <li key={choice.href}>
                  <a
                    className="underline underline-offset-4"
                    href={choice.href}
                  >
                    {choice.name}
                  </a>{" "}
                  {choice.fit}
                  {(details || choice.source) && (
                    <p className="mt-1 mb-0 text-[var(--b-text-secondary)]">
                      {details}{" "}
                      {choice.source && (
                        <a
                          className="underline underline-offset-4"
                          href={choice.source[1]}
                        >
                          {choiceSource(choice)}
                        </a>
                      )}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        </Shelf>
      )}
      {page.reading?.perspective?.source && (
        <a
          className={link + " self-start"}
          href={page.reading.perspective.source.url}
        >
          {page.reading.perspective.source.label}
          <IconArrowUpRight size={16} aria-hidden />
        </a>
      )}
      {verdict && (
        <Recommendation
          heading={
            page.locale === "en-US"
              ? article.verdict
              : t("section.recommendation")
          }
          text={verdict}
        />
      )}
      {english && (
        <ComparisonQuestions
          filesLive={files}
          slug={guide.slug}
          items={page.stage2?.questions}
          heading={page.locale === "en-US" ? undefined : t("section.questions")}
        />
      )}
      {!decision && page.choice && primary && (
        <>
          <Link
            className={link + " self-start"}
            to={path("/apps/store/" + primary.id + "/")}
          >
            <EvenIcon src={appIcon(primary)} size={32} />
            {t("store.modDetail.about", { app: primary.name })}
            <IconArrowRight size={15} aria-hidden />
          </Link>
        </>
      )}
      {readingNotes && (
        <ReadingNotes locale={page.locale} choice={readingNotes} />
      )}
      {related.length > 0 && (
        <RelatedGuides
          title={
            page.locale === "en-US"
              ? reviewCopy.related
              : t("nav.relatedGuides")
          }
          items={related.map((entry) => ({
            name: titleFor(entry),
            path: entry.path,
            icon: <GuideIcon guide={entry} />,
            detail: guideAppNames(entry, page.locale, page.orders),
          }))}
        />
      )}
      {scores.length > 0 && (
        <HowWeGrade>
          <nav
            aria-label={english ? article.related : t("nav.relatedLinks")}
            className={researchLinks}
          >
            {page.fieldwork && (
              <MeasurementsDownload
                slug={guide.slug}
                fieldwork={page.fieldwork}
              />
            )}
            {apps.map((app) => (
              <Link key={app.id} to={path("/apps/store/" + app.id + "/")}>
                {t("downloadPage.findApp", { app: app.name })}
              </Link>
            ))}
            {english &&
              (page.stage2?.links ?? guideData(guide.slug)?.links ?? []).map(
                (item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {item.label}
                  </a>
                ),
              )}
          </nav>
          {english &&
            (
              page.stage2?.method ??
              guideData(guide.slug)?.method ??
              originalValues(page.originalScores).cells[1]?.native
            )
              ?.split("\n\n")
              .map((paragraph) => (
                <p key={paragraph} className="m-0 max-w-[80ch] leading-relaxed">
                  <Highlights text={paragraph} />
                </p>
              ))}
        </HowWeGrade>
      )}
      <Credits items={words?.credits} />
      <Link
        className={link + " self-start underline!"}
        to={path(alternativesPath)}
      >
        {page.hub}
      </Link>
    </>
  );
}

export function StoreAlternatives({ page }: { page: Page }) {
  const guide = alternatives.find((item) => item.path === page.path);
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges" className="overflow-clip!">
        <GridInner className={panel}>
          {guide ? (
            <EvidenceLabels.Provider value={page.evidenceLabels}>
              <Guide guide={guide} page={page} />
            </EvidenceLabels.Provider>
          ) : (
            <Hub page={page} />
          )}
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}

function guideIllustration(
  page: Page,
  appId: string,
  illustration: { mod: string; alt: string } | undefined = page.reading
    ?.options[appId]?.illustration,
) {
  const exampleMod =
    illustration &&
    page.tasks.find(
      ({ mod }) => mod.app === appId && mod.id === illustration.mod,
    )?.mod;
  return exampleMod && "width" in exampleMod
    ? {
        src: modImage(exampleMod),
        width: exampleMod.width,
        height: exampleMod.height,
        alt: illustration.alt,
      }
    : undefined;
}

// Editorial content for the English comparison edition.
const article = {
  desktop: "Other desktop suites to consider",
  suiteScope:
    "The GenOffice example covers one edit from the command line. LibreOffice’s command-line tool saved 20 files without edits. The ONLYOFFICE example comes from its documentation. None of these examples affects the grades above.",
  samples: "Sample files",
  more: "Learn more about ",
  view: "See the ",
  workspace: " interface",
  sourceCode: "Source code", // i18n-ignore: English editorial edition.
  related: "Related links",
  verdict: "Should you switch?",
  editorMods: "Show mods by editor",
};
