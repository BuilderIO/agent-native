import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronDown } from "@tabler/icons-react";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";

import "./store-guide-nav.css";
import { benchmarkIndex, benchmarkMethodology } from "./benchmark-pages";
import { reviews } from "./guides";
import type { Switching } from "./guides/switching";
import type { Compatibility, Credit } from "./guides/types";
import { BesideTable } from "./store-beside-table";
import { directory, feedbackMeaning } from "./store-community-data";
import {
  type AppPrice,
  editorPrice,
  isFreeApp,
} from "./store-comparison-sources";
import { isListed, storeApps } from "./store-content";
import { DataDate } from "./store-data-date";
import { useEvidenceLabel } from "./store-evidence-labels";
import { FileTable } from "./store-file-table";
import { Grade, GradedHeading } from "./store-grade";
import type { GradedProduct } from "./store-grade-table";
import { Highlights } from "./store-highlights";
import { StoreActions } from "./store-open";
import { CreditLine, creditText, FullCredits } from "./store-picture-credit";
import { Price } from "./store-price";
import { featuresText, weightsText } from "./store-scoring";
import { useStorePath } from "./store-site-flag";
import { SwitchingAnswer } from "./store-switching";
import { rowGrid, StoreRow } from "./store-tiles";

const copy = {
  nav: "On this page",
  apps: "Apps",
  sections: "Sections",
  method: "Sources and grading",
  credits: "Credits",
  license: "License",
  feedback:
    "The bar shows how those reports break down. Bug trackers, support forums and reviews of phone apps outside this comparison don’t count.",
};

const section =
  "min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12";
const heading = "m-0 text-2xl font-medium tracking-tight";

const sectionLabels = {
  interface: "The apps",
  matrix: "Features",
  "file-compatibility": "Compatibility",
  performance: "Performance",
  workflows: "What’s it like to use?",
  prices: "Price",
  reports: "User feedback",
  development: "Development",
  customization: "Customization",
  "editor-mods": "Mods",
  mods: "Mods",
  recommendation: "Should you switch?",
  questions: "FAQs",
  scoring: "How we grade",
};
type SectionId = keyof typeof sectionLabels;
const sectionTextKeys: Record<SectionId, string> = {
  interface: "section.interface",
  matrix: "section.matrix",
  "file-compatibility": "section.fileCompatibility",
  performance: "section.performance",
  workflows: "section.workflows",
  prices: "section.prices",
  reports: "section.reports",
  development: "section.development",
  customization: "section.customization",
  "editor-mods": "section.editorMods",
  mods: "section.mods",
  recommendation: "section.recommendation",
  questions: "section.questions",
  scoring: "section.scoring",
};
type ListedApp = Pick<
  GradedProduct,
  "name" | "icon" | "overall" | "pending" | "href"
>;

/** The last of these places the reader has scrolled to. */
function placeReached(ids: string[]) {
  let reached = "";
  let nearest = -Infinity;
  for (const id of ids) {
    const target = document.getElementById(id);
    // User feedback can start inside an app's section. That's still the apps.
    if (!target || target.parentElement?.closest("#interface")) continue;
    const { top } = target.getBoundingClientRect();
    if (top <= 150 && top >= nearest) [reached, nearest] = [id, top];
  }
  return reached;
}

/** How many icons the pile shows, and how far apart they sit. */
const pile = { most: 3, step: 12 };

/**
 * A small pile of the page's app icons. While one app is being read, only its
 * icon shows. The box keeps its size, so nothing beside it moves. The short
 * delay skips apps that scroll by too fast to read.
 */
function AppIcons({ apps, reading }: { apps: ListedApp[]; reading: number }) {
  const shown = Math.min(apps.length, pile.most);
  const middle = ((pile.most - 1) * pile.step) / 2;
  const first = middle - ((shown - 1) * pile.step) / 2;
  return (
    <span aria-hidden className="relative h-5 w-[42px] shrink-0">
      {apps.map(({ name, icon }, i) => {
        const alone = reading >= 0;
        const visible = alone ? i === reading : i < shown;
        const x = alone || !visible ? middle : first + i * pile.step;
        // Apps further down the page come up from below.
        const y = !alone || visible ? 0 : i < reading ? -5 : 5;
        return (
          <span
            key={name}
            className="absolute top-px left-0 rounded-[22%] bg-[var(--b-bg-page)] ring-1 ring-[var(--b-bg-page)] transition-[transform,opacity] delay-75 duration-200 ease-out motion-reduce:transition-none [&>img]:size-[18px]!"
            style={{
              transform: `translate(${x}px, ${y}px)`,
              opacity: visible ? 1 : 0,
              zIndex: apps.length - i,
            }}
          >
            {icon}
          </span>
        );
      })}
    </span>
  );
}

/** A button in the sticky bar that lists the page's apps. */
function AppsMenu({
  apps,
  current,
  reading,
}: {
  apps: ListedApp[];
  /** The link of the app being read. */
  current: string;
  reading: boolean;
}) {
  const t = useT();
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const app = reading ? apps.findIndex(({ href }) => href === current) : -1;
  const place = useCallback(() => {
    const from = button.current?.getBoundingClientRect();
    if (!from || !list.current) return;
    list.current.style.top = from.bottom + 13 + "px";
    list.current.style.left = Math.max(16, from.left - 20) + "px";
  }, []);
  useEffect(() => {
    if (!open) return;
    addEventListener("scroll", place, true);
    addEventListener("resize", place);
    return () => {
      removeEventListener("scroll", place, true);
      removeEventListener("resize", place);
    };
  }, [open, place]);
  return (
    <div className="hidden xl:block">
      <button
        ref={button}
        type="button"
        popoverTarget={id}
        aria-current={reading ? "location" : undefined}
        className="relative flex cursor-pointer items-center gap-1 hover:text-[var(--b-text-primary)] aria-[current=location]:text-[var(--b-text-primary)]"
      >
        <AppIcons apps={apps} reading={app} />
        <span className="ms-0.5">
          {t("nav.apps")}
          {apps[app] && <span className="sr-only">: {apps[app].name}</span>}
        </span>
        <IconChevronDown
          size={15}
          aria-hidden
          className={"transition-transform " + (open ? "rotate-180" : "")}
        />
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        onBeforeToggle={({ newState }) => {
          if (newState === "open") place();
        }}
        onToggle={({ newState }) => setOpen(newState === "open")}
        className="inset-auto m-0 max-h-[calc(100vh-8rem)] w-72 overflow-y-auto rounded-lg border border-border bg-popover p-1.5 text-sm text-popover-foreground shadow-xl"
      >
        <ul className="m-0 list-none p-0">
          {apps.map(({ name, icon, overall, href }) => (
            <li key={name}>
              <a
                href={href}
                aria-current={href === current ? "location" : undefined}
                onClick={() => list.current?.hidePopover()}
                className="flex min-h-11 items-center gap-3 rounded-md px-3 no-underline! hover:bg-[var(--b-bg-raised)] aria-[current=location]:bg-[var(--b-bg-raised)]"
              >
                {icon}
                <span className="min-w-0 flex-1 truncate">{name}</span>
                <Grade value={overall} scoreFirst />
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function SectionNav({
  compact = false,
  sections,
  apps = [],
  action,
  order = [],
}: {
  action?: ReactNode;
  compact?: boolean;
  sections: Partial<Record<SectionId, boolean>>;
  /** Sections this page shows first. The rest keep their usual order. */
  order?: SectionId[];
  /** Lists these under "Apps", in place of the link to the apps section. */
  apps?: ListedApp[];
}) {
  const t = useT();
  const nav = useRef<HTMLElement>(null);
  const [docked, setDocked] = useState(false);
  const [active, setActive] = useState("");
  const [app, setApp] = useState("");
  const shown = { recommendation: true, questions: true, scoring: true };
  const present: Partial<Record<string, boolean>> = { ...shown, ...sections };
  const links = [
    ...new Set([...order, ...(Object.keys(sectionLabels) as SectionId[])]),
  ]
    .filter((id) => present[id])
    .map((id) => [id, t(sectionTextKeys[id])] as const);
  const ids = links.map(([id]) => id).join();
  const listed = apps.filter(({ href }) => href);
  const appLinks = listed.map(({ href }) => href).join();
  useEffect(() => {
    function update() {
      setDocked(
        Math.round(nav.current?.getBoundingClientRect().top ?? 0) === 64,
      );
      setActive(placeReached(ids.split(",")));
      const passed = appLinks.split(",").filter((href) => {
        const target = document.getElementById(href.slice(1));
        return target && target.getBoundingClientRect().top <= 150;
      });
      setApp(passed.at(-1) ?? "");
    }
    update();
    window.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [ids, appLinks]);
  useEffect(() => {
    const bar = nav.current;
    const link = bar?.querySelector<HTMLElement>("[aria-current]");
    if (bar && link && bar.scrollWidth > bar.clientWidth)
      bar.scrollLeft =
        link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2;
  }, [active]);
  const others = links.filter(([id]) => !listed.length || id !== "interface");
  const options = others.map(([id, label]) => (
    <option key={id} value={id}>
      {label}
    </option>
  ));
  // All 13 links fit from 1280 px. Narrower windows get the menu.
  // The shadow hides rings that reach past the sides of the page as they scroll by.
  return (
    <nav
      ref={nav}
      aria-label={t("nav.onThisPage")}
      data-review={compact || apps.length === 0 || undefined}
      className="guide-nav sticky top-16 z-30 -mt-4 flex min-h-[58px] items-center gap-3.5 overflow-x-auto border-y border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] shadow-[-8px_0_var(--b-bg-page),8px_0_var(--b-bg-page)] py-2 text-sm whitespace-nowrap text-[var(--b-text-secondary)] md:-mt-8"
    >
      <select
        className="w-full min-w-0 bg-[var(--b-bg-page)] text-base text-[var(--b-text-primary)] xl:hidden"
        aria-label={t("nav.onThisPage")}
        value={
          listed.length > 0 && active === "interface" ? app.slice(1) : active
        }
        onChange={(event) => {
          window.location.hash = event.target.value;
        }}
      >
        <option value="" disabled>
          {t("nav.onThisPage")}
        </option>
        {listed.length > 0 ? (
          <>
            <optgroup label={t("nav.apps")}>
              {listed.map(({ name, href }) => (
                <option key={name} value={href?.slice(1)}>
                  {name}
                </option>
              ))}
            </optgroup>
            <optgroup label={t("nav.sections")}>{options}</optgroup>
          </>
        ) : (
          options
        )}
      </select>
      <div className="guide-rail contents">
        <div className="guide-anchors hidden xl:flex items-center gap-3.5">
          {listed.length > 0 && (
            <AppsMenu
              apps={listed}
              current={app}
              reading={active === "interface"}
            />
          )}
          {others.map(([id, label]) => (
            <a
              key={id}
              className="hidden xl:block hover:text-[var(--b-text-primary)] aria-[current=location]:text-[var(--b-text-primary)]"
              aria-current={active === id ? "location" : undefined}
              href={"#" + id}
            >
              {label}
            </a>
          ))}
        </div>
        {docked && action && (
          <div className="guide-get ms-auto hidden shrink-0 sm:block">
            {action}
          </div>
        )}
      </div>
    </nav>
  );
}

export function Prices({
  localized = false,
  names,
  plans,
  outside = {},
}: {
  localized?: boolean;
  names: readonly string[];
  /** The price and website of an app missing from the shared list. */
  outside?: Partial<Record<string, { href: string; price: AppPrice }>>;
  plans?: string | undefined;
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const label = useEvidenceLabel();
  const showDetails = locale === "en-US" || localized;
  return (
    <section id="prices" className={"grid gap-5 " + section}>
      <h2 className={heading}>{t("prices.heading")}</h2>
      {showDetails &&
        plans?.split("\n\n").map((paragraph) => (
          <p
            key={paragraph}
            className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]"
          >
            <Highlights text={paragraph} />
          </p>
        ))}
      <dl className="m-0 w-full divide-y divide-[var(--b-border-subtle)] rounded-xl border border-[var(--b-border-subtle)]">
        {names.map((name) => {
          const own = outside[name];
          const price = own?.price ?? editorPrice(name);
          const review = reviews.find((item) => item.name === name);
          const app = storeApps.find(
            (item) => item.id === review?.id || item.name === name,
          );
          const free = isFreeApp(price.label);
          const action =
            free && app && isListed(app.id) ? (
              <StoreActions guide type="app" id={app.id} outline />
            ) : null;
          return (
            <div
              className={
                "grid grid-cols-[minmax(0,1fr)_fit-content(50%)] items-baseline gap-x-5 gap-y-2 px-4 py-4 sm:px-5 md:items-center md:gap-x-6 " +
                (showDetails
                  ? "md:grid-cols-[minmax(9.5rem,12.5rem)_minmax(6rem,10.5rem)_minmax(0,1fr)_auto]"
                  : "md:grid-cols-[minmax(9.5rem,14rem)_minmax(0,1fr)_auto]")
              }
              key={name}
            >
              <dt className="min-w-0 font-medium">
                {review ? (
                  <a
                    className="hover:underline"
                    data-an-prefetch="viewport"
                    href={sitePathForLocale(review.path, locale)}
                  >
                    {name}
                  </a>
                ) : own ? (
                  <a className="hover:underline" href={own.href}>
                    {name}
                  </a>
                ) : (
                  name
                )}
              </dt>
              <dd className="m-0 min-w-0 text-end text-sm font-medium tabular-nums md:text-start">
                {free ? (
                  <Price label={price.label} />
                ) : (
                  <a className="underline! underline-offset-4" href={price.url}>
                    <Price label={price.label} />
                  </a>
                )}
              </dd>
              {showDetails && (
                <dd className="col-span-2 m-0 min-w-0 max-w-[56ch] text-sm leading-relaxed text-[var(--b-text-secondary)] md:col-span-1">
                  <Highlights text={label(price.note)} />
                </dd>
              )}
              {action && (
                <dd className="col-span-2 m-0 flex items-center md:col-span-1 md:justify-end">
                  {action}
                </dd>
              )}
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function FileCompatibility({
  heading: title,
  table,
  body,
  evidence,
  switching,
  score,
  children,
}: Omit<Compatibility, "samples"> & {
  /** A review shows its app’s Compatibility grade. */
  score?: number | null | undefined;
  /** What people can bring along. It replaces the written answer for the same apps. */
  switching?: Switching | undefined;
  /** More results, under the table. */
  children?: ReactNode;
}) {
  if (switching)
    return (
      <section id="file-compatibility" className={"grid gap-4 " + section}>
        <SwitchingAnswer switching={switching} score={score}>
          {children}
        </SwitchingAnswer>
      </section>
    );
  const text = (
    <>
      {(body ? body.split("\n\n") : []).map((paragraph) => (
        <p
          key={paragraph}
          className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]"
        >
          <Highlights text={paragraph} />
        </p>
      ))}
      <a
        className="w-fit text-sm font-medium underline! underline-offset-4"
        href={evidence.href}
      >
        {evidence.label}
      </a>
    </>
  );
  return (
    <section id="file-compatibility" className={"grid gap-5 " + section}>
      <GradedHeading value={score} field="Compatibility">
        {title}
      </GradedHeading>
      {table ? (
        <BesideTable
          fits={
            Boolean(body) && table.columns.length <= 2 && table.rows.length <= 3
          }
          lead={
            table.takeaway && (
              <p className="m-0 max-w-[68ch] text-base leading-relaxed">
                <Highlights text={table.takeaway} />
              </p>
            )
          }
          rest={text}
        >
          <FileTable {...table} evidenceHref={evidence.href} />
          {children}
        </BesideTable>
      ) : (
        <>
          {text}
          {children}
        </>
      )}
    </section>
  );
}

export function Credits({ items = [] }: { items?: Credit[] | undefined }) {
  const t = useT();
  if (!items.length) return <FullCredits />;
  return (
    <section id="credits" className={"grid gap-4 " + section}>
      <h2 className={heading}>{t("nav.credits")}</h2>
      <ul className={"m-0 list-none space-y-1.5 p-0 " + creditText}>
        {items.map((item) => (
          <li key={item.text}>
            <CreditLine credits={[item]} />
          </li>
        ))}
      </ul>
      <FullCredits />
    </section>
  );
}

export function HowWeGrade({
  localized = false,
  original,
  children,
}: {
  localized?: boolean;
  /** The app a review compares with. */
  original?: string;
  children: ReactNode;
}) {
  const t = useT();
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const label = useEvidenceLabel();
  const showDetails = locale === "en-US" || localized;
  const path = useStorePath();
  const text = "m-0 max-w-[68ch] leading-relaxed";
  return (
    <section id="scoring" className={section}>
      <h2 className={heading}>{t("grades.howWeGrade")}</h2>
      <details className="group mt-3 border-b border-[var(--b-border-subtle)]">
        <summary className="flex cursor-pointer list-none items-center gap-2 py-5 text-lg leading-snug [&::-webkit-details-marker]:hidden">
          {t("nav.sourcesAndGrading")}
          <IconChevronDown
            size={18}
            aria-hidden
            className="shrink-0 group-open:rotate-180"
          />
        </summary>
        <div className="grid gap-4 pb-6 text-[var(--b-text-secondary)]">
          <p className={text}>{t("feedback.gradeRule")}</p>
          <p className={text}>{t("feedback.fileRule")}</p>
          {showDetails && (
            <>
              <p className={text}>{label(weightsText())}</p>
              <p className={text}>{label(featuresText(original))}</p>
              <p className={text}>
                <Highlights
                  text={
                    localized
                      ? t("store.howto.versus.feedback")
                      : `**User feedback.** ${feedbackMeaning} ${copy.feedback}`
                  }
                />{" "}
                <a
                  href={directory + "README.md"}
                  className="underline! underline-offset-4"
                >
                  {t("feedback.sourcesMethod")}
                </a>{" "}
                · <DataDate section="sentiment" />
              </p>
            </>
          )}
          {children}
          {showDetails && (
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-[var(--b-text-primary)] [&_a]:underline! [&_a]:underline-offset-4">
              <Link to={path(benchmarkMethodology.path)}>
                {label(benchmarkMethodology.title)}
              </Link>
              <Link to={path(benchmarkIndex.path)}>
                {label(benchmarkIndex.title)}
              </Link>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}

export function RelatedGuides({
  title,
  items,
}: {
  title: string;
  items: { name: string; path: string; icon: ReactNode; detail?: string }[];
}) {
  const t = useT();
  const path = useStorePath();
  const grid =
    items.length === 1
      ? "grid max-w-xl"
      : items.length === 2
        ? "grid gap-4 md:grid-cols-2"
        : rowGrid;
  return (
    <nav aria-labelledby="related-guides" className={section}>
      <h2 className={heading} id="related-guides">
        {title}
      </h2>
      <div className={"mt-5 " + grid}>
        {items.map((item) => {
          const [page = "", hash] = item.path.split("#");
          const compares = page.startsWith("/apps/alternatives/");
          return (
            <StoreRow
              key={item.path}
              to={path(page) + (hash ? "#" + hash : "")}
              icon={item.icon}
              name={item.name}
              summary={item.detail}
              action={t(
                compares ? "alternatives.compare" : "store.viewDetails",
              )}
            />
          );
        })}
      </div>
    </nav>
  );
}
