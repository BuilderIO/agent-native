import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconChevronDown,
  IconArrowRight,
  IconArrowUpRight,
} from "@tabler/icons-react";
import { useState, useEffect, useRef } from "react";
import { Link } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  benchmarkIndex,
  codingStudy,
  benchmarkMethodology,
} from "./benchmark-pages";
import {
  alternatives,
  alternativesPath,
  type Comparison,
} from "./store-alternatives-data";
import { guideScore } from "./store-benchmark-compatibility";
import type { RankingRows } from "./store-benchmark-ranking";
import { editorChoice } from "./store-choices";
import { CodingComparison } from "./store-coding-comparison";
import { CommunityReports } from "./store-community";
import { modGuide, guideTitle, type comparisonPage } from "./store-comparison";
import { ComparisonQuestions } from "./store-comparison-questions";
import { desktopSuites } from "./store-comparison-sources";
import {
  appScreenshots,
  appGroups,
  canPromote,
  groupForApp,
} from "./store-content";
import { openPencilSlides } from "./store-design-comparisons";
import { Development } from "./store-development-chart";
import { DiagramTiming } from "./store-diagram-timing";
import { DiagramTrial } from "./store-diagram-trial";
import { EditorLabel } from "./store-editor-label";
import {
  BoardSamples,
  PhotoSamples,
  EditorTiming,
  DesignSamples,
} from "./store-editor-timing";
import { ExtensionCatalog } from "./store-extension-catalog";
import {
  type Fieldwork,
  hasGuideTimings,
  trialNames,
  FieldFeedback,
  WorkflowTrial,
  MeasurementsDownload,
} from "./store-fieldwork";
import { DesignFidelity, PsdFidelity } from "./store-file-fidelity";
import { groupReport } from "./store-group-report-data";
import { GuideScores } from "./store-guide-scores";
import { Highlights } from "./store-highlights";
import {
  InterfaceGallery,
  publisherScreenshot,
} from "./store-interface-gallery";
import {
  publisherScreens,
  interfaceReferences,
  webScreens,
} from "./store-interface-sources";
import { modDetail } from "./store-mod-details";
import { ModRows } from "./store-mods";
import { modImage } from "./store-mods-data";
import { modName } from "./store-mods-text";
import { OfficeFiles } from "./store-office-files";
import { MakeModAction, StoreActions } from "./store-open";
import { modHref, modsHub } from "./store-pages";
import { themedTiles } from "./store-palettes";
import { StoreDisclaimer } from "./store-parts";
import { FeatureReport } from "./store-photo-report";
import { featureReport } from "./store-photo-report-data";
import {
  Customization,
  GroupQuickReview,
  EditorPrices,
} from "./store-quick-review";
import { recommendations } from "./store-recommendations";
import { reviews, reviewCopy, reviewFor } from "./store-review-data";
import { useStorePath } from "./store-site-flag";
import { TemplateStudy } from "./store-template-study";
import {
  AppIcon,
  FeatureCard,
  Shelf,
  StoreScreenshot,
  rowGrid,
} from "./store-tiles";
import { comparisonTrial } from "./store-trial-data";
import { StoreTrial } from "./store-trials";
type Page = ReturnType<typeof comparisonPage> & {
  fieldwork?: Fieldwork | undefined;
  scores?: RankingRows | undefined;
};
const panel =
  "flex flex-col gap-10 md:gap-14 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const title =
  "m-0 text-balance text-[clamp(2rem,4vw,3.75rem)] leading-[1.06] font-medium tracking-[-0.04em] [overflow-wrap:anywhere]";
const intro =
  "m-0 text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]";
const body = intro + " lg:max-w-[75%]";
const link =
  "inline-flex items-center gap-2 text-sm font-medium text-[var(--b-text-primary)] hover:underline underline-offset-4";
const researchLinks =
  "flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium [&_a]:underline! [&_a]:underline-offset-4";

function useGuideTitle() {
  const { locale } = useLocale();
  const t = useT();
  return (guide: Comparison) =>
    guideTitle(
      guide,
      locale,
      guide.slug === "tldraw"
        ? t("alternatives.diagram.title")
        : t("alternatives.linkTitle", { product: guide.name }),
    );
}

function GuideIcon({ guide }: { guide: Comparison }) {
  const { locale } = useLocale();
  const paired =
    guide.slug === "tldraw" ||
    (locale === "en-US" &&
      (editorChoice(guide.slug) ||
        [
          "claude-code",
          "google-chrome",
          "google-photos",
          "capcut",
          "amplitude",
          "superhuman",
        ].includes(guide.slug)));
  const size = paired ? 29 : 40;
  return (
    <span
      className="relative flex size-11 shrink-0 items-center justify-center"
      aria-hidden
    >
      {paired && (
        <span className="absolute start-0 top-0">
          <AppIcon app={guide.apps[0]} size={31} />
        </span>
      )}
      <img
        alt=""
        loading="lazy"
        decoding="async"
        src={`/store-preview/brands/${guide.slug}.png`}
        width={size}
        height={size}
        className={
          "rounded-[22%] object-contain " +
          (paired
            ? "absolute end-0 bottom-0 shadow-sm ring-2 ring-[var(--b-bg-page)]"
            : "size-10")
        }
      />
    </span>
  );
}

const resourceRow =
  "flex min-w-0 items-center gap-3 rounded-xl p-2.5 text-[var(--b-text-primary)] no-underline hover:bg-[var(--b-bg-raised)] hover:no-underline";
export function GuideLinks({ list }: { list: Comparison[] }) {
  const titleFor = useGuideTitle();
  const path = useStorePath();
  return (
    <div className={rowGrid}>
      {list.map((guide) => (
        <Link key={guide.slug} className={resourceRow} to={path(guide.path)}>
          <GuideIcon guide={guide} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">
              {titleFor(guide)}
            </span>
            <span className="block text-sm text-[var(--b-text-secondary)]">
              {guide.apps.map((app) => app.name).join(", ")}
            </span>
          </span>
          <IconArrowRight
            size={17}
            className="shrink-0 rtl:rotate-180"
            aria-hidden
          />
        </Link>
      ))}
    </div>
  );
}

function GuideCards({
  list,
  eager = false,
}: {
  list: Comparison[];
  eager?: boolean;
}) {
  const path = useStorePath();
  const t = useT();
  const titleFor = useGuideTitle();
  const promos = list.map((guide) => ({ id: guide.apps[0].id, ...guide }));
  return (
    <div className="grid gap-5 md:grid-cols-2">
      {themedTiles(promos).map(({ item, theme }) => (
        <FeatureCard
          key={item.slug}
          name={titleFor(item)}
          badge={<GuideIcon guide={item} />}
          theme={theme}
          action={t("alternatives.compare")}
          image={item.shot.src}
          dimensions={item.shot}
          eager={eager}
          summary={item.apps.map((app) => app.name).join(", ")}
          to={path(item.path)}
        />
      ))}
    </div>
  );
}

function Hub({ page }: { page: Page }) {
  const path = useStorePath();
  const t = useT();
  const featured = alternatives
    .filter((guide) => canPromote(guide.apps[0].id))
    .slice(0, 2);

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
      <GuideCards list={featured} eager />
      {appGroups.map((group) => {
        const list = alternatives.filter(
          (guide) =>
            !featured.includes(guide) &&
            groupForApp(guide.apps[0]) === group.id,
        );
        // Keep short shelves compact and avoid featuring the same editor twice.
        const cards: Comparison[] = [];
        if (list.length >= 4) {
          for (const entry of list) {
            if (
              canPromote(entry.apps[0].id) &&
              !cards.some((card) => card.apps[0] === entry.apps[0])
            )
              cards.push(entry);
            if (cards.length === 2) break;
          }
        }
        const pair = cards.length === 2 ? cards : [];
        return list.length ? (
          <Shelf key={group.id} title={t(`store.${group.id}`)}>
            {pair.length > 0 && <GuideCards list={pair} />}
            <GuideLinks list={list.filter((entry) => !pair.includes(entry))} />
          </Shelf>
        ) : null;
      })}
    </>
  );
}

export function SectionNav({
  pair,
  office = false,
  performance = true,
  mods = true,
}: {
  pair: boolean;
  office?: boolean;
  performance?: boolean;
  mods?: boolean;
}) {
  const nav = useRef<HTMLElement>(null);
  const [active, setActive] = useState("");
  const links = [
    ["interface", "Interface"],
    ["matrix", "Features"],
    ["prices", "Pricing"],
    ...(office ? [["office-files", "Compatibility"]] : []),
    ...(pair ? [["file-compatibility", "File imports"]] : []),
    ...(performance ? [["performance", "Performance"]] : []),
    ["reports", "User feedback"],
    ["development", "Development"],
    ["customization", "Customization"],
    ...(mods ? [["editor-mods", "Mods"]] : []),
    ["recommendation", "Recommendation"],
    ["questions", "FAQs"],
    ["scoring", "How we grade ↓"],
  ];
  useEffect(() => {
    const bar = nav.current;
    if (!bar) return;
    const anchors = Array.from(bar.querySelectorAll("a"));
    function update() {
      let current = "";
      for (const anchor of anchors) {
        const section = document.getElementById(anchor.hash.slice(1));
        if (section && section.getBoundingClientRect().top <= 150)
          current = section.id;
      }
      setActive(current);
    }
    update();
    window.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [pair, office, performance, mods]);
  useEffect(() => {
    const bar = nav.current,
      link = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && link && bar.scrollWidth > bar.clientWidth)
      bar.scrollLeft =
        link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
  }, [active]);
  return (
    <nav
      ref={nav}
      aria-label={article.nav}
      className="sticky top-16 z-30 -mt-10 flex gap-5 md:-mt-14 overflow-x-auto border-y border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] py-3 text-sm whitespace-nowrap text-[var(--b-text-secondary)]"
    >
      {links.map(([id, label]) => (
        <a
          key={id}
          className="hover:text-[var(--b-text-primary)] aria-[current=location]:text-[var(--b-text-primary)] last:ms-auto last:text-blue-300 light:last:text-blue-800"
          aria-current={active === id ? "location" : undefined}
          href={"#" + id}
        >
          {label}
        </a>
      ))}
    </nav>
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
            <AppIcon app={app} size={24} />
            {name}
            <IconArrowRight size={15} aria-hidden />
          </a>
        ) : guide?.apps[0]?.name === name ? (
          <span className="inline-flex items-center gap-2">
            <AppIcon app={guide.apps[0]} size={24} />
            {name}
          </span>
        ) : guide &&
          (guide.name === name || (summary && name === columns[1])) ? (
          <span className="inline-flex items-center gap-2">
            <img
              loading="lazy"
              decoding="async"
              src={`/store-preview/brands/${guide.slug}.png`}
              alt=""
              width={24}
              height={24}
              className="rounded-[22%]"
            />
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
  app,
}: {
  app?: string;
  choice: NonNullable<Page["choice"]>;
}) {
  const [expanded, setExpanded] = useState(false);
  return (
    <section
      id={app ? "reports" : "references"}
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {app ? article.reports : "Further reading"}
        </h2>
        <button
          type="button"
          aria-controls="guide-references"
          aria-expanded={expanded}
          className={link + " cursor-pointer"}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? "Hide sources" : "View sources"}
          <IconChevronDown
            size={16}
            aria-hidden
            className={expanded ? "rotate-180" : ""}
          />
        </button>
      </div>
      {app && <CommunityReports app={app} />}
      <div
        hidden={Boolean(app) && !expanded}
        className={
          app && !expanded ? "hidden" : "mt-5 grid gap-6 md:grid-cols-2"
        }
      >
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
  figma: ["illustrator", "tldraw"],
  illustrator: ["figma", "photoshop"],
  tldraw: ["miro", "lucidchart"],
  miro: ["tldraw", "lucidchart"],
  lucidchart: ["miro", "tldraw"],
  "google-photos": ["lightroom", "photoshop"],
  capcut: ["premiere-pro", "final-cut-pro"],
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
  audacity: "A stereo waveform below the playback and recording controls",
  soundcraft: "Audio clips arranged across color-coded tracks",
  cadcraft: "A floor plan with room dimensions and drafting tools",
  filmcraft: "A captioned launch video above a multitrack timeline",
  opencode: "A coding session showing the files changed to add task due dates",
  zed: "Source code beside a list of commits and a branch graph",
  drawdb: "A database diagram with lines linking related columns across tables",
  syncthing: "A shared folder and connected devices with their sync status",
  gridcraft: "A quarterly sales table with column and pie charts",
  univer: "An order spreadsheet with colored status labels",
  rustyfiles: "A project folder with file sizes, types and modification dates",
  mail: "An inbox with a conversation open next to the message list",
  calendar: "A week of appointments with a daily agenda on the right",
  brave: "A video with a summary and key points in the sidebar",
  wordcraft: "A handbook with a heading outline and a formatting ribbon",
  immich: "A photo library with landscape thumbnails grouped by day",
  vectorcraft: "A neon poster with its vector objects in the Layers panel",
  designcraft: "A two-page spread with columns and layout guides",
  lightcraft: "A black-and-white landscape with a filmstrip and tone controls",
  clips: "A video library with screen recording options open",
  mermaid: "Diagram source beside a server and database diagram",
  graphviz: "DOT source beside a network of connected places",
  openclaw: "A conversation about choosing a cover photo for a trail guide",
  comfyui: "Connected image processing nodes and a preview of a purple bottle",
  excalidraw: "A flowchart linking sketches, prototypes, feedback and release",
  appflowy: "A workspace with a welcome page and a checklist",
  stackedit: "Markdown travel notes beside their formatted preview",
  notecraft: "A notebook page with headings, lists and an equation",
  openslide: "An operating plan slide with the deck outline and slide settings",
  compositor: "An image on a gradient background with transform controls",
  photocraft: "The Great Wave with a Curves adjustment above the layer list",
  deckcraft: "A slide showing the path from sunlight to an aurora",
  solidcraft: "A 3D mounting plate with a raised cylinder and two holes",
  materialcraft:
    "A brick material shown as a node graph, texture and rendered cube",
  texturecraft: "A retro television model beside its flat texture layout",
  "super-productivity": "Today’s task list with time estimates and subtasks",
  "code-server": "A code editor with a file explorer and a minimap",
  lapce: "A code completion list open below the current line",
  codeedit: "Two source files open side by side",
  ghostty: "The command palette filtered to copy commands",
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
    alt: "Agent-Native Mail showing a planning conversation alongside the inbox and contact details",
  },
};

// Captions accompany the English-only editorial screenshots.
const englishCaptions = {
  mailcraft: "This sample inbox can’t send or receive mail.",
  squoosh: "With the Limit size mod, 2.79 MB became 199 kB.",
};
function heroImage(
  page: Page,
  slug: string,
  app: Comparison["apps"][number],
  index: number,
): { shot: Page["shot"]; alt: string; caption?: string } | undefined {
  const shots = appScreenshots(app);
  const shot = index === 0 ? page.shot : shots.at(0);
  if (!shot) return;
  if (page.locale !== "en-US" || page.decision)
    return { shot, alt: index === 0 ? page.imageAlt : app.name };

  if (app.id === "openslide" && slug === "pitch" && shots[2])
    return {
      shot: shots[2],
      alt: "Open Slide presenter view with a timer, next slide and speaker notes",
    };
  if (app.id === "musescore" && shots[1])
    return {
      shot: shots[1],
      alt: "MuseScore Studio displaying a short score in standard notation",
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
  if (app.id === "drawdb" && slug === "dbdiagram-io")
    return {
      shot: {
        src: "/store-preview/workflows/db-drawdb.webp",
        width: 1440,
        height: 900,
      },
      alt: "drawDB linking each book to its author through the author ID column",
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
  if (app.id === "squoosh")
    return {
      shot: {
        src: "/store-preview/workflows/visual-sq-after.webp",
        width: 1440,
        height: 960,
      },
      alt: "Squoosh comparing the fur on a red panda before and after JPEG compression",
      caption: englishCaptions.squoosh,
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

function ComparisonHero({
  apps,
  page,
  slug,
}: {
  apps: Comparison["apps"];
  page: Page;
  slug: string;
}) {
  const [active, setActive] = useState(0);
  const { decision } = page;

  const windows = apps
    .flatMap((app, i) => {
      const image = heroImage(page, slug, app, i);
      return image
        ? [
            {
              name: app.name,
              icon: "/store-preview/icons/" + app.icon,
              ...image,
            },
          ]
        : [];
    })
    .slice(0, 4);
  if (decision) {
    windows.push({
      name: decision.reference.name,
      icon: "/store-preview/brands/" + slug + ".png",
      shot: decision.editor,
      alt: decision.editor.alt,
    });
  }
  const reference = page.locale === "en-US" && publisherScreens[slug];
  if (!decision && reference && reference.width && reference.height) {
    windows.push({
      name: reference.app,
      icon: "/store-preview/brands/" + slug + ".png",
      shot: {
        src: reference.src,
        width: reference.width,
        height: reference.height,
      },
      alt: reference.caption,
    });
  }
  const step = 13 / Math.max(1, windows.length - 1);
  const offset = (windows.length - 1) * step;
  return (
    <div className="min-w-0">
      <div className="relative aspect-[8/5]">
        {windows.map(({ name, shot, alt }, i) => {
          const depth = (i - active + windows.length) % windows.length;
          const ratio = shot.width / shot.height / (8 / 5);
          const frame = 100 - offset;
          const width = frame * Math.min(1, ratio);
          const height = frame * Math.min(1, 1 / ratio);
          return (
            <a
              key={name}
              href={depth === 0 ? shot.src : undefined}
              target="_blank"
              rel="noreferrer"
              aria-hidden={depth !== 0}
              className={
                "absolute rounded-lg shadow-xl motion-safe:transition-[left,top] " +
                (depth === 0 ? "cursor-zoom-in" : "pointer-events-none")
              }
              style={{
                width: width + "%",
                left: (100 - offset - width) / 2 + depth * step + "%",
                top: (100 - offset - height) / 2 + offset - depth * step + "%",
                height: height + "%",
                zIndex: windows.length - depth,
              }}
            >
              <StoreScreenshot
                {...shot}
                hero
                alt={alt}
                className="h-full w-full rounded-lg object-contain"
              />
            </a>
          );
        })}
      </div>
      {windows[active]?.caption && (
        <p className="mt-2 mb-0 text-center text-sm text-[var(--b-text-secondary)]">
          {windows[active].caption}
        </p>
      )}
      {windows.length > 1 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1">
          {windows.map(({ name, icon }, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={active === i}
              onClick={() => setActive(i)}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 text-sm text-[var(--b-text-secondary)] hover:bg-white/5 aria-pressed:bg-white/10 aria-pressed:text-[var(--b-text-primary)]"
            >
              <img
                decoding="async"
                loading="lazy"
                src={icon}
                alt=""
                className="size-[22px] object-contain"
                width={22}
                height={22}
              />
              {name}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function guideScreens(
  guide: Comparison,
  apps: Comparison["apps"],
  page: Page,
) {
  const captures = new Map<
    string,
    { src: string; alt: string; caption: string }[]
  >();
  const { decision } = page;
  const primary = apps[0];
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
        name === product.replace(/^Microsoft /, "") + " for the web",
    ) ?? name;
  if (decision) {
    const image =
      highlight && (modDetail(highlight)?.screenshot ?? modImage(highlight));
    captures.set(primary.name, [
      {
        ...(decision.galleryPair?.app ?? {
          src: page.shot.src,
          alt: decision.alt,
        }),
        caption: decision.canvas,
      },
      decision.detail,
      ...(image
        ? [{ src: image, alt: decision.modAlt, caption: decision.example }]
        : []),
    ]);
    captures.set(decision.reference.name, [
      {
        ...(decision.galleryPair?.original ?? decision.editor),
        caption: decision.originalCanvas,
      },
      decision.originalDetail,
      decision.reference,
    ]);
  }
  const web = page.locale === "en-US" && webScreens[guide.slug];
  if (web) captures.set(guide.name, [web]);
  const publisher = publisherScreens[guide.slug];
  const reference = interfaceReferences[guide.slug];
  if (publisher)
    captures.set(publisher.app, [
      {
        src: publisher.src,
        alt: publisher.caption,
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
    slides.push({ src: shot.src, alt: shot.caption, caption: shot.caption });
    captures.set(name, slides);
  }
  if (guide.slug === "figma" && page.locale === "en-US")
    captures.set("OpenPencil", [...openPencilSlides]);
  for (const app of apps) {
    if (decision && app === primary) continue;
    const name = displayName(app.name);
    if (roster.length && !roster.includes(name)) continue;
    const slides = captures.get(name) ?? [];
    const shot = appScreenshots(app).at(0);
    if (shot && !slides.some((item) => item.src === shot.src)) {
      const caption =
        heroDescriptions[app.id] ??
        page.reading?.options[app.id]?.fit ??
        page.items.find((item) => item.name === app.name)?.description ??
        app.name;
      slides.push({ src: shot.src, alt: app.name + " · " + caption, caption });
    }
    if (slides.length) captures.set(name, slides);
  }
  return {
    captures,
    roster,
    displayName,
    primary,
    highlight,
    publisher,
    reference,
    decision,
  };
}
function GuideInterfaces({
  guide,
  apps,
  screens,
}: {
  guide: Comparison;
  apps: Comparison["apps"];
  screens: ReturnType<typeof guideScreens>;
}) {
  const path = useStorePath();
  const {
    captures,
    roster,
    displayName,
    primary,
    highlight,
    publisher,
    reference,
    decision,
  } = screens;
  if (!captures.size) return null;
  const entries = Array.from(captures).sort(
    ([a], [b]) => roster.indexOf(a) - roster.indexOf(b),
  );
  const single = entries.length === 1;
  return (
    <section id="interface" className="scroll-mt-32">
      <h2 className="mb-5 text-2xl font-medium tracking-tight">
        {article.interface}
      </h2>
      {decision && (
        <p className={body + " mb-5"}>
          <Highlights text={decision.overview} />
        </p>
      )}
      <div
        className={
          single
            ? "max-w-3xl"
            : entries.length === 3
              ? "grid gap-6 lg:grid-cols-3"
              : "grid gap-7 md:grid-cols-2"
        }
      >
        {entries.map(([name, slides]) => {
          const app = guide.apps.find(
            (item) => displayName(item.name) === name,
          );
          const review = reviewFor(app?.id);
          return (
            <div
              key={name}
              id={app && apps.length === 1 ? "option-" + app.id : undefined}
              className="min-w-0 scroll-mt-32"
            >
              <h3 className="mb-3 flex items-center gap-2 text-lg font-medium">
                {app ? (
                  <AppIcon app={app} size={24} />
                ) : (
                  <img
                    loading="lazy"
                    decoding="async"
                    width={24}
                    height={24}
                    src={"/store-preview/brands/" + guide.slug + ".png"}
                    alt=""
                    className="size-6 object-contain"
                  />
                )}
                {review ? (
                  <Link to={review.path} className="hover:underline">
                    {name}
                  </Link>
                ) : (
                  name
                )}
              </h3>
              <InterfaceGallery slides={slides} />
              {decision?.reference.name === name && (
                <a href={decision.reference.url} className={link + " mt-3"}>
                  {decision.reference.label}
                  <IconArrowUpRight size={16} aria-hidden />
                </a>
              )}
              {highlight && app === primary && (
                <Link className={link + " mt-3"} to={modHref(path, highlight)}>
                  {modName(highlight.id)} mod
                  <IconArrowRight size={16} aria-hidden />
                </Link>
              )}
              {publisher?.app === name && (
                <a href={publisher.source} className={link + " mt-2"}>
                  {article.source}
                  <IconArrowUpRight size={15} aria-hidden />
                </a>
              )}
              {app && (apps.length === 1 || decision) && (
                <Link
                  to={path("/apps/store/" + app.id + "/")}
                  className={link + " mt-2"}
                >
                  {article.more + app.name}
                  <IconArrowRight size={15} aria-hidden />
                </Link>
              )}
            </div>
          );
        })}
      </div>
      {reference && (
        <a href={reference} className={link + " mt-4"}>
          {article.view + guide.name + article.workspace}
          <IconArrowUpRight size={15} aria-hidden />
        </a>
      )}
    </section>
  );
}

function Guide({ guide, page }: { guide: Comparison; page: Page }) {
  const path = useStorePath();
  const t = useT();
  const { decision } = page;

  const primary =
    guide.apps.find((app) => app.id === page.primaryId) ?? guide.apps[0];
  const apps: Comparison["apps"] = [
    primary,
    ...guide.apps.filter((app) => app !== primary),
  ];
  const screens = guideScreens(guide, apps, page);
  const single = apps.length === 1;
  const compared = !!page.choice;
  const exercise =
    single && page.locale === "en-US"
      ? page.reading?.options[primary.id]
      : undefined;
  const subtitle =
    page.locale === "en-US" &&
    guide.slug !== "photoshop" &&
    (single || compared)
      ? (guideSubtitles[guide.slug] ?? article.alternative + guide.name)
      : undefined;
  const report = guide.slug === "photoshop" && page.locale === "en-US";
  const scores = page.scores ?? [];
  const office = ["word", "excel", "powerpoint"].includes(guide.slug);
  const additional = page.fieldwork?.additionalTrials ?? [];
  const extra = additional.at(0);
  const hasPrimary = hasGuideTimings(page.fieldwork?.trial);
  const extras = hasPrimary ? additional : additional.slice(1);
  const otherApps = apps.slice(1);
  const first = page.items[0];
  const highlight = page.tasks.find(
    (task) => task.mod.id === decision?.mod,
  )?.mod;
  if (!first) throw new Error("Missing comparison items for " + guide.slug);
  const verdict =
    page.reading?.takeaway ??
    (page.locale === "en-US" ? recommendations[guide.slug] : undefined);
  const group = page.locale === "en-US" && groupReport(guide.slug);
  const desktopEditors = Boolean(group && guide.slug === "vs-code");
  const [modHost, setModHost] = useState("");
  const scoreGrid =
    page.locale === "en-US"
      ? (page.fieldwork?.grid ?? featureReport(guide.slug))
      : undefined;
  const desktop = desktopSuites[guide.slug];
  const modTasks = page.tasks.filter(({ mod }) => mod.id !== highlight?.id);
  const modApps = apps.filter((app) =>
    modTasks.some(({ mod }) => mod.app === app.id),
  );
  const tabbed = page.locale === "en-US" && modApps.length > 1;
  const activeHost = modApps.find((app) => app.id === modHost) ?? modApps[0];
  const neighbors = reading[guide.slug];
  const related = alternatives
    .filter(
      (entry) =>
        entry !== guide &&
        (neighbors
          ? neighbors.includes(entry.slug)
          : groupForApp(entry.apps[0]) === groupForApp(primary)) &&
        entry.apps.every((app) => canPromote(app.id)),
    )
    .slice(0, 3);
  return (
    <>
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          {subtitle || single ? (
            <AppIcon app={primary} size={76} />
          ) : (
            <img
              loading="lazy"
              decoding="async"
              src={`/store-preview/brands/${guide.slug}.png`}
              width={52}
              height={52}
              className="size-13 object-contain"
              alt=""
            />
          )}
          <h1
            className={
              subtitle ? title + " lg:text-[clamp(3rem,5vw,4.5rem)]" : title
            }
          >
            {subtitle ? (
              <>
                {primary.name}{" "}
                <span className="mt-2 block text-balance text-[clamp(1.25rem,2.2vw,2rem)] leading-tight font-normal tracking-[-0.02em] text-[var(--b-text-secondary)]">
                  {subtitle}
                </span>
              </>
            ) : (
              page.title
            )}
          </h1>
          <p className={intro}>
            <Highlights
              text={page.choice?.lead ?? page.reading?.lead ?? page.description}
            />
          </p>
          {!report && (single || compared) && (
            <div className="flex flex-wrap items-center gap-5 self-start">
              <StoreActions type="app" id={primary.id} />
              {page.locale === "en-US" && primary.source && (
                <a className={link} href={primary.source}>
                  {article.sourceCode}
                  <IconArrowUpRight size={16} aria-hidden />
                </a>
              )}
            </div>
          )}
        </div>
        <ComparisonHero
          key={guide.slug}
          slug={guide.slug}
          apps={compared && !report ? [primary] : apps}
          page={page}
        />
      </div>
      {report ? (
        <div className="grid gap-6 border-t border-[var(--b-border-subtle)] pt-6 lg:grid-cols-3">
          {reviews.map((review) => (
            <section
              key={review.id}
              id={"score-" + review.id}
              className="scroll-mt-32"
            >
              <h2 className="m-0 text-xl font-medium">
                <Link
                  className="inline-flex items-center gap-2 hover:underline"
                  to={review.path}
                >
                  <EditorLabel name={review.name} />
                  <IconArrowRight size={18} aria-hidden />
                </Link>
              </h2>
              <p className="mt-2 mb-1 font-medium">{review.choice}</p>
              <p className={body}>{review.reason}</p>
              <Link to={review.path} className={link + " mt-3 underline!"}>
                {reviewCopy.link}
              </Link>
            </section>
          ))}
          <section>
            <h2 className="m-0 text-xl font-medium">{reviewCopy.original}</h2>
            <p className={body + " mt-2"}>{reviewCopy.keep}</p>
          </section>
        </div>
      ) : (
        scores.length > 0 && (
          <GuideScores
            rows={
              subtitle && scores.length > 1
                ? scores.filter((row) => row.id === primary.id)
                : scores
            }
            fieldwork={page.fieldwork}
          />
        )
      )}
      {page.locale === "en-US" && (
        <SectionNav
          pair={Boolean(decision)}
          office={office}
          performance={desktopEditors || hasPrimary || Boolean(extra)}
          mods={modApps.length > 0}
        />
      )}
      {page.locale === "en-US" && (
        <GuideInterfaces guide={guide} apps={apps} screens={screens} />
      )}
      {report && <TemplateStudy editor="photoshop" />}
      {page.locale === "en-US" && (
        <FeatureReport
          slug={guide.slug}
          guide={guide}
          {...(scores.length === 1 && scores[0]
            ? { score: guideScore(scores[0]).values[0] ?? null }
            : {})}
          {...(page.fieldwork?.grid ? { grid: page.fieldwork.grid } : {})}
        />
      )}
      {report && scoreGrid ? (
        <EditorPrices names={scoreGrid.apps} />
      ) : (
        scoreGrid && (
          <GroupQuickReview
            group={scoreGrid}
            guide={guide}
            fieldwork={page.fieldwork}
          />
        )
      )}
      {desktop && scoreGrid && (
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
                  {article.source}
                </a>
              </div>
            ))}
          </div>
        </section>
      )}
      {!report && page.choice && (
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
      {exercise?.example && (
        <details className="group min-w-0">
          <summary className="flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden">
            {exercise.fit}
            <IconChevronDown
              size={16}
              className="shrink-0 transition-transform group-open:rotate-180"
            />
          </summary>
          <div className="mt-4 grid min-w-0 max-w-prose gap-4">
            <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
              <Highlights text={exercise.detail} />
            </p>
            <ExampleCode text={exercise.example} />
          </div>
        </details>
      )}
      {desktopEditors && <ExtensionCatalog />}
      {decision && guide.slug === "photoshop" && <PhotoSamples showDecoder />}
      {decision && guide.slug === "figma" && <DesignSamples />}
      {group && guide.slug === "miro" && <BoardSamples />}
      {decision && guide.slug === "photoshop" && <PsdFidelity />}
      {decision && guide.slug === "figma" && <DesignFidelity />}
      {page.locale === "en-US" && <OfficeFiles slug={guide.slug} />}
      {page.locale === "en-US" && !decision && comparisonTrial(guide.slug) && (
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
      {page.fieldwork?.trial && (
        <WorkflowTrial
          trial={page.fieldwork.trial}
          names={trialNames(page.fieldwork)}
          score={scores.length === 1 ? (scores[0]?.performance ?? null) : null}
        />
      )}
      {extra && !hasPrimary && (
        <WorkflowTrial trial={extra} names={extra.runs.map((r) => r.app)} />
      )}
      {extras.map((trial, index) =>
        hasGuideTimings(trial) ? (
          <details key={trial.source} className="group/extra min-w-0">
            <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-lg border border-[var(--b-border-default)] px-4 py-3 text-center text-sm font-medium hover:bg-white/5 [&::-webkit-details-marker]:hidden">
              {article.moreTasks} · {trial.runs[0]?.tasks.length} ·{" "}
              {trial.runs.map((r) => r.app).join(" vs. ")}
              <IconChevronDown
                size={17}
                aria-hidden
                className="group-open/extra:rotate-180"
              />
            </summary>
            <WorkflowTrial
              id={"performance-" + (index + 2)}
              trial={trial}
              names={trial.runs.map((r) => r.app)}
            />
          </details>
        ) : (
          <WorkflowTrial key={trial.source} trial={trial} names={[]} />
        ),
      )}
      {guide.slug === "tldraw" && <DiagramTrial reverse={page.reverse} />}
      {group && guide.slug === "miro" && <DiagramTiming />}
      {page.fieldwork?.feedback && (
        <FieldFeedback benchmark feedback={page.fieldwork.feedback} />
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
              {apps.map((app, i) => (
                <a
                  key={app.id}
                  href={"#option-" + app.id}
                  className="group flex gap-4 border-t border-[var(--b-border-subtle)] py-5 no-underline hover:no-underline"
                >
                  <AppIcon app={app} size={36} />
                  <span className="min-w-0">
                    <span className="block font-medium text-[var(--b-text-primary)] group-hover:underline underline-offset-4">
                      {app.name} ↓
                    </span>
                    <span className="mt-1 block leading-relaxed text-[var(--b-text-secondary)]">
                      {page.items[i]?.description}
                    </span>
                  </span>
                </a>
              ))}
            </div>
          </section>
        )}
      {!compared && (!single || page.locale !== "en-US") && (
        <section>
          {page.locale === "en-US" && (
            <h2 className="mb-5 text-2xl font-medium tracking-tight">
              {article.options}
            </h2>
          )}
          <div
            className={
              page.locale === "en-US"
                ? "grid gap-7 md:grid-cols-2"
                : "grid gap-10"
            }
          >
            {apps.map((app, i) => {
              const item = page.items.at(i);
              if (!item)
                throw new Error("Missing comparison item for " + app.id);
              const option = page.reading?.options[app.id];
              const shots = appScreenshots(app);
              const shot =
                page.locale === "en-US"
                  ? undefined
                  : (shots.at(1) ?? (!single ? shots.at(0) : undefined));
              return (
                <section
                  id={"option-" + app.id}
                  key={app.id}
                  className="scroll-mt-28 border-t border-[var(--b-border-subtle)] pt-8"
                >
                  <div
                    className={
                      shot
                        ? "grid items-center gap-6 md:grid-cols-2 md:gap-12"
                        : "flex flex-wrap items-center justify-between gap-5"
                    }
                  >
                    <div className="flex min-w-0 max-w-prose flex-col items-start gap-4">
                      <h2 className="m-0 text-xl font-medium tracking-tight">
                        <Link
                          to={path(item.path)}
                          className="inline-flex items-center gap-3 underline-offset-4 hover:underline"
                        >
                          <AppIcon app={app} size={36} />
                          {app.name}
                          <IconArrowRight size={17} aria-hidden />
                        </Link>
                      </h2>
                      {option ? (
                        <p className="m-0 leading-relaxed text-[var(--b-text-secondary)]">
                          <Highlights text={option.detail} />
                        </p>
                      ) : item.features ? (
                        <ul className="m-0 grid gap-x-6 gap-y-1 ps-4 text-[var(--b-text-secondary)] sm:grid-cols-2">
                          {item.features.map((feature) => (
                            <li key={feature} className="list-disc">
                              {feature}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className={intro}>{item.description}</p>
                      )}
                      {option?.example && <ExampleCode text={option.example} />}
                      <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-3">
                        {!single && <StoreActions type="app" id={app.id} />}
                        <Link className={link} to={path(item.path)}>
                          {t("store.modDetail.about", { app: app.name })}
                          <IconArrowRight size={15} aria-hidden />
                        </Link>
                      </div>
                    </div>
                    {shot && (
                      <StoreScreenshot
                        {...(guideIllustration(page, app.id) ?? {
                          ...shot,
                          alt: app.name,
                        })}
                        hero={false}
                        className={
                          "block h-auto w-full rounded-xl border border-[var(--b-border-subtle)]" +
                          (i % 2 ? " md:order-first" : "")
                        }
                      />
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </section>
      )}
      {group && (
        <section
          id="reports"
          className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
        >
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            {article.reports}
          </h2>
          <CommunityReports app={guide.slug} />
        </section>
      )}
      {decision && page.choice && (
        <ReadingNotes choice={page.choice} app={decision.app} />
      )}
      {page.locale === "en-US" && guide.path === codingStudy.path && (
        <section
          id={codingStudy.hash.slice(1)}
          className="min-w-0 scroll-mt-32 space-y-4 border-t border-[var(--b-border-subtle)] pt-8"
        >
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            {codingStudy.title}
          </h2>
          <CodingComparison />
        </section>
      )}
      {verdict && (
        <section
          id="recommendation"
          className="scroll-mt-32 rounded-xl bg-[var(--b-bg-alternative)] p-5 sm:p-8"
        >
          <h2 className="mt-0 mb-3 text-2xl font-medium tracking-tight text-[var(--b-text-link)]">
            {article.verdict}
          </h2>
          <p className="m-0 max-w-[72ch] text-pretty text-lg leading-relaxed text-[var(--b-text-highlight)] [&_strong]:font-semibold">
            <Highlights text={verdict} />
          </p>
        </section>
      )}
      {scoreGrid && (
        <Development
          showGrade={!report}
          names={
            guide.path === codingStudy.path
              ? [...new Set([...scoreGrid.apps, "OpenCode"])]
              : scoreGrid.apps
          }
        />
      )}
      {scoreGrid && (
        <Customization
          showGrade={!report}
          names={scoreGrid.apps}
          modHosts={
            new Map(
              modApps.map((app) => [screens.displayName(app.name), app.id]),
            )
          }
          selectHost={setModHost}
        />
      )}
      {modApps.map((app) => {
        if (tabbed && app !== activeHost) return null;
        const tasks = modTasks.filter(({ mod }) => mod.app === app.id);
        const promos =
          page.locale === "en-US"
            ? tasks.filter((t) => modImage(t.mod)).slice(0, 2)
            : [];
        const compact = tasks.filter((t) => !promos.includes(t));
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
                aria-label={article.editorMods}
                className="flex flex-wrap gap-2 border-b border-[var(--b-border-subtle)] pb-4"
              >
                {modApps.map((app) => (
                  <button
                    key={app.id}
                    type="button"
                    aria-pressed={app === activeHost}
                    onClick={() => setModHost(app.id)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--b-border-default)] px-3 py-2 text-sm text-[var(--b-text-secondary)] aria-pressed:border-[var(--b-text-primary)] aria-pressed:text-[var(--b-text-primary)]"
                  >
                    <AppIcon app={app} size={22} />
                    {app.name}
                  </button>
                ))}
              </div>
            )}
            {page.locale === "en-US" && (
              <p className="m-0 max-w-[88ch] leading-relaxed text-[var(--b-text-secondary)]">
                {modGuide.intro}
                <Link
                  className="text-[var(--b-text-primary)] underline! underline-offset-4"
                  to={path(modGuide.path) + modGuide.hash}
                >
                  {modGuide.action}
                </Link>
                {modGuide.end}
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
            {promos.length > 0 && (
              <div className="grid gap-6 lg:grid-cols-2 lg:gap-8">
                {promos.map(({ mod, summary }) => (
                  <Link
                    key={mod.id}
                    id={"mod-" + mod.id}
                    to={modHref(path, mod)}
                    className="group flex min-w-0 scroll-mt-36 items-center gap-4 rounded-xl text-[var(--b-text-primary)] no-underline! sm:gap-6"
                  >
                    <span className="relative w-[42%] shrink-0 sm:w-[48%]">
                      <StoreScreenshot
                        hero={false}
                        src={modImage(mod)}
                        {...("width" in mod
                          ? { width: mod.width, height: mod.height }
                          : {})}
                        className="block w-full rounded-lg border border-[var(--b-border-subtle)]"
                        alt=""
                      />
                      <span className="absolute -bottom-1 start-1 rounded-lg bg-[var(--b-bg-page)] p-0.5 shadow-sm">
                        <AppIcon app={app} size={28} />
                      </span>
                    </span>
                    <span className="flex min-w-0 flex-col items-start gap-1.5 [overflow-wrap:anywhere]">
                      <span className="text-base leading-snug font-medium tracking-tight sm:text-lg">
                        {modName(mod.id)}
                      </span>
                      <span className="text-sm leading-snug text-[var(--b-text-secondary)]">
                        {summary}
                      </span>
                      <span className="mt-1 text-sm underline underline-offset-4 group-hover:decoration-2">
                        {t("store.viewMod")}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
            {compact.length > 0 && (
              <ModRows
                list={compact.map((task) => task.mod)}
                summaries={Object.fromEntries(
                  tasks.map((task) => [task.mod.id, task.summary]),
                )}
              />
            )}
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
      {!decision && page.choice && (
        <>
          <Link className={link + " self-start"} to={path(first.path)}>
            <AppIcon app={primary} size={32} />
            {t("store.modDetail.about", { app: primary.name })}
            <IconArrowRight size={15} aria-hidden />
          </Link>
          <ReadingNotes choice={page.choice} />
        </>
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
      {page.locale === "en-US" && <ComparisonQuestions slug={guide.slug} />}
      {report && (
        <Shelf title={reviewCopy.other}>
          <p className={body}>{reviewCopy.outside}</p>
          <ul className="m-0 list-none space-y-2 p-0">
            {reviewCopy.choices.map(([name, url, fit]) => (
              <li key={url}>
                <a className="underline underline-offset-4" href={url}>
                  {name}
                </a>{" "}
                {fit}
              </li>
            ))}
          </ul>
        </Shelf>
      )}
      {subtitle && scores.length > 1 && (
        <GuideScores
          rows={scores.filter((row) => row.id !== primary.id)}
          fieldwork={page.fieldwork}
          showName
        />
      )}
      {!report && compared && otherApps.length > 0 && (
        <Shelf title={t("store.otherAlternatives", { product: guide.name })}>
          <div className={rowGrid}>
            {otherApps.map((app) => (
              <Link
                key={app.id}
                to={path("/apps/store/" + app.id + "/")}
                className={resourceRow}
              >
                <AppIcon app={app} size={44} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">
                    {app.name}
                  </span>
                  <span className="block text-sm text-[var(--b-text-secondary)]">
                    {t(`store.summaries.${app.id}`)}
                  </span>
                </span>
                <IconArrowRight size={16} className="shrink-0" aria-hidden />
              </Link>
            ))}
          </div>
        </Shelf>
      )}
      {scores.length > 0 && (
        <section
          id="scoring"
          className="scroll-mt-32 space-y-4 border-t border-[var(--b-border-subtle)] pt-8"
        >
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            {article.scoring}
          </h2>
          <p className={body}>{article.scoringText}</p>
          <p className={body}>{article.feedbackRule}</p>
          <nav aria-label={article.related} className={researchLinks}>
            {page.fieldwork && (
              <MeasurementsDownload
                slug={guide.slug}
                fieldwork={page.fieldwork}
              />
            )}
            <Link to={path(benchmarkMethodology.path)}>
              {benchmarkMethodology.title}
            </Link>
            <Link to={path(benchmarkIndex.path)}>{benchmarkIndex.title}</Link>
            {apps.map((app) => (
              <Link key={app.id} to={path("/apps/store/" + app.id + "/")}>
                {t("downloadPage.findApp", { app: app.name })}
              </Link>
            ))}
            {guide.path === codingStudy.path && (
              <Link to={path("/apps/alternatives/claude-code/")}>
                <EditorLabel name="Claude Code" />
                {" vs. "}
                <EditorLabel name="OpenCode" />
              </Link>
            )}
          </nav>
        </section>
      )}
      {related.length > 0 && (
        <Shelf title={t("store.explore")}>
          {page.locale === "en-US" && guide.slug === "claude-code" && (
            <Link
              className={link}
              to={path(codingStudy.path) + codingStudy.hash}
            >
              <EditorLabel name="T3 Code" />
              {" vs. "}
              <EditorLabel name="OpenCode" />
              <IconArrowRight size={16} aria-hidden />
            </Link>
          )}
          <GuideLinks list={related} />
        </Shelf>
      )}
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
          {guide ? <Guide guide={guide} page={page} /> : <Hub page={page} />}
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
const guideSubtitles: Partial<Record<string, string>> = {
  onenote: "A scratchpad for quick sketches alongside OneNote",
  outlook: "An offline demo for Microsoft Outlook users",
  gmail: "An open-source email client for Gmail",
  "google-calendar": "An open-source calendar for Google Calendar users",
  superhuman: "An open-source alternative to Superhuman",
  loom: "An open-source alternative to Loom",
  chatgpt: "A ChatGPT alternative for local and hosted models",
  amplitude: "An alternative to Amplitude for product analytics",
};

const article = {
  alternative: "A free, open-source alternative to ",
  desktop: "Other desktop suites to consider",
  suiteScope:
    "We checked one edit with the GenOffice command line and 20 unedited saves with LibreOffice. The ONLYOFFICE example comes from its documentation. These separate checks don’t count toward the grades above.",
  samples: "Sample files",
  interface: "Interface comparison",
  options: "Top alternatives",
  source: publisherScreenshot,
  more: "Learn more about ",
  view: "See the ",
  workspace: " interface",
  reports: "User feedback",
  sourceCode: "Source code", // i18n-ignore: English editorial edition.
  scoring: "How we grade",
  related: "Related links",
  moreTasks: "More tasks",
  scoringText:
    "Core features count for 40%, file or extension compatibility for 20%, performance for 20%, development for 10% and user sentiment for 10%. We redistribute the weight of unscored categories across the others. A score of 90 earns an A, 75 a B and 50 a C. The development letter also accounts for how recently the project was active.",
  feedbackRule:
    "For sentiment, we count sources with at least 40 firsthand reports each and exclude support forums. You can still read the full sample above.",
  verdict: "Our recommendation",
  nav: "On this page",
  editorMods: "Show mods by editor",
};
