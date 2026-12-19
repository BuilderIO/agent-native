import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowRight,
  IconArrowUpRight,
} from "@tabler/icons-react";
import { Link } from "react-router";

import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  alternatives,
  alternativesPath,
  type Comparison,
} from "./store-alternatives-data";
import {
  customizationLabel,
  guideTitle,
  type comparisonPage,
} from "./store-comparison";
import { appGroups, canPromote, groupForApp } from "./store-content";
import { DiagramTrial } from "./store-diagram-trial";
import { listingText } from "./store-listing-copy";
import { modDetail } from "./store-mod-details";
import { ModRows } from "./store-mods";
import { modImage } from "./store-mods-data";
import { StoreActions } from "./store-open";
import { modHref, modsHub } from "./store-pages";
import { themedTiles, tint } from "./store-palettes";
import { MacDownload, StoreDisclaimer } from "./store-parts";
import { useStorePath } from "./store-site-flag";
import { AppIcon, FeatureCard, Shelf, StoreScreenshot } from "./store-tiles";
import { StoreTrial } from "./store-trials";

type Page = ReturnType<typeof comparisonPage>;
const panel =
  "flex flex-col gap-8 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const title =
  "m-0 text-balance text-[clamp(2rem,4vw,3.75rem)] leading-[1.06] font-medium tracking-[-0.04em] [overflow-wrap:anywhere]";
const body =
  "m-0 max-w-[56ch] text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]";
const link =
  "inline-flex items-center gap-2 text-sm font-medium text-[var(--b-text-primary)] hover:underline underline-offset-4";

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

function GuideLinks({ list }: { list: Comparison[] }) {
  const titleFor = useGuideTitle();
  const path = useStorePath();
  return (
    <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((guide) => (
        <Link
          key={guide.slug}
          className="group flex min-w-0 items-center gap-3 rounded-xl p-3 text-[var(--b-text-primary)] no-underline hover:bg-[var(--b-bg-raised)] hover:no-underline"
          to={path(guide.path)}
        >
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{titleFor(guide)}</span>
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

function Hub({ page }: { page: Page }) {
  const path = useStorePath();
  const t = useT();
  const titleFor = useGuideTitle();
  const featured = alternatives
    .filter((guide) => canPromote(guide.apps[0].id))
    .slice(0, 2);
  const promos = featured.map((guide) => ({ id: guide.apps[0].id, ...guide }));
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex flex-col gap-4">
          <h1 className={title}>{page.title}</h1>
          <p className={body}>{page.description}</p>
        </div>
        <MacDownload />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        {themedTiles(promos).map(({ item, theme }) => (
          <FeatureCard
            key={item.slug}
            name={titleFor(item)}
            theme={theme}
            action={t("alternatives.compare")}
            image={item.shot.src}
            dimensions={item.shot}
            eager
            summary={item.apps.map((app) => app.name).join(", ")}
            to={path(item.path)}
          />
        ))}
      </div>
      {appGroups.map((group) => {
        const list = alternatives.filter(
          (guide) =>
            !featured.includes(guide) &&
            groupForApp(guide.apps[0]) === group.id,
        );
        return list.length ? (
          <Shelf key={group.id} title={t(`store.${group.id}`)}>
            <GuideLinks list={list} />
          </Shelf>
        ) : null;
      })}
    </>
  );
}

function ComparisonDetails({
  choice,
}: {
  choice: NonNullable<Page["choice"]>;
}) {
  const { columns, rows, voices, sources } = choice;
  return (
    <>
      <section id="differences">
        <h2 className="mb-5 text-2xl font-medium tracking-tight">
          {"Where they differ"}
        </h2>
        <div
          className="hidden gap-8 pb-4 font-semibold md:grid md:grid-cols-[1fr_2fr_2fr]"
          aria-hidden
        >
          <span />
          {columns.map((name) => (
            <span key={name}>{name}</span>
          ))}
        </div>
        {rows.map(([key, left, right]) => (
          <div
            key={key}
            className="grid gap-3 border-t border-[var(--b-border-subtle)] py-5 md:grid-cols-[1fr_2fr_2fr] md:gap-8"
          >
            <h3 className="m-0 text-base font-semibold">{key}</h3>
            {[left, right].map((description, i) => (
              <p
                key={columns[i]}
                className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]"
              >
                <strong className="font-medium text-[var(--b-text-primary)] md:sr-only">
                  {columns[i]}
                  {" · "}
                </strong>
                {description.split("**").map((part, index) =>
                  index === 1 ? (
                    <strong
                      key={part}
                      className="font-normal text-[var(--b-text-primary)]"
                    >
                      {part}
                    </strong>
                  ) : (
                    part
                  ),
                )}
              </p>
            ))}
          </div>
        ))}
      </section>
      <section
        id="reports"
        className="grid gap-8 border-y border-[var(--b-border-subtle)] py-8 md:grid-cols-[2fr_1fr] md:gap-14"
      >
        <div>
          <h2 className="m-0 text-2xl font-medium tracking-tight">
            {"From people using the tools"}
          </h2>
          {voices.map(({ label, url, body: report }) => (
            <div key={url} className="mt-5">
              <a className={link + " underline"} href={url}>
                {label}
                <IconArrowUpRight size={16} aria-hidden />
              </a>
              <p className="mt-2 mb-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)]">
                {report}
              </p>
            </div>
          ))}
        </div>
        <div>
          <h2 className="mb-5 text-2xl font-medium tracking-tight">
            {"Product documentation"}
          </h2>
          <ul className="m-0 grid list-none gap-4 p-0">
            {sources.map(({ label, url }) => (
              <li key={url}>
                <a className={link + " underline"} href={url}>
                  {label}
                  <IconArrowUpRight
                    size={16}
                    className="shrink-0"
                    aria-hidden
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}

const reading: Partial<Record<string, string[]>> = {
  photoshop: ["lightroom", "pixelmator"],
  lightroom: ["photoshop"],
  figma: ["illustrator", "tldraw"],
  illustrator: ["figma", "photoshop"],
  tldraw: ["miro", "lucidchart"],
  word: ["google-docs", "acrobat"],
  acrobat: ["word"],
};

function Guide({ guide, page }: { guide: Comparison; page: Page }) {
  const path = useStorePath();
  const t = useT();
  const { decision } = page;
  const primary =
    guide.apps.find((app) => app.id === page.primaryId) ?? guide.apps[0];
  const apps = [primary, ...guide.apps.filter((app) => app !== primary)];
  const first = page.items[0];
  const highlight = page.tasks.find(
    (task) => task.mod.id === decision?.mod,
  )?.mod;
  const image =
    highlight && (modDetail(highlight)?.screenshot ?? modImage(highlight));
  if (!first) throw new Error("Missing comparison items for " + guide.slug);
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
          <h1 className={title}>{page.title}</h1>
          <p className={body}>{page.description}</p>
        </div>
        <Link
          to={path(first.path)}
          className={
            "block rounded-2xl bg-linear-to-br p-[6%] " +
            tint(appGroups.findIndex((g) => g.id === groupForApp(primary)))
          }
        >
          <StoreScreenshot
            {...page.shot}
            hero
            className="block h-auto w-full rounded-lg shadow-xl"
            alt={page.imageAlt}
          />
        </Link>
      </div>
      {page.choice && <ComparisonDetails choice={page.choice} />}
      {guide.slug === "tldraw" ? (
        <DiagramTrial reverse={page.reverse} />
      ) : (
        page.locale === "en-US" && <StoreTrial slug={guide.slug} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Link
          to={path(first.path)}
          className="flex items-center gap-3 text-lg font-medium"
        >
          <AppIcon app={primary} size={40} />
          {primary.name}
          <IconArrowRight size={18} aria-hidden />
        </Link>
        <StoreActions type="app" id={primary.id} />
      </div>
      {decision && highlight && image && (
        <Link
          to={modHref(path, highlight)}
          className="grid items-center gap-6 no-underline md:grid-cols-2 md:gap-12"
        >
          <StoreScreenshot
            src={image}
            hero={false}
            alt={decision.modAlt}
            className="w-full rounded-xl border border-[var(--b-border-subtle)]"
          />
          <div>
            <h2 className="mb-3 text-2xl font-medium tracking-tight text-[var(--b-text-primary)]">
              {decision.customize}
            </h2>
            <p className={body}>{decision.example}</p>
            <span className={link + " mt-4"}>
              {t("store.viewMod")}
              <IconArrowRight size={16} aria-hidden />
            </span>
          </div>
        </Link>
      )}
      <table className="w-full table-fixed border-collapse text-start text-sm leading-relaxed sm:text-base">
        <thead>
          <tr className="text-[var(--b-text-secondary)]">
            <th
              scope="col"
              className="w-[38%] py-3 pe-3 text-start font-medium sm:w-1/3"
            >
              {t("store.apps")}
            </th>
            <th scope="col" className="py-3 text-start font-medium">
              {t("alternatives.workflow")}
            </th>
          </tr>
        </thead>
        <tbody>
          {apps.map((app, i) => {
            const item = page.items.at(i);
            if (!item) throw new Error("Missing comparison item for " + app.id);
            const { comparison, summary } = listingText(app.id, t);
            return (
              <tr
                key={app.id}
                className="border-t border-[var(--b-border-subtle)]"
              >
                <th scope="row" className="py-5 pe-3 text-start font-medium">
                  <Link
                    to={path(item.path)}
                    className="flex flex-wrap items-center gap-3 text-[var(--b-text-primary)] underline-offset-4 hover:underline"
                  >
                    <AppIcon app={app} size={36} />
                    <span className="[overflow-wrap:anywhere]">{app.name}</span>
                  </Link>
                  {!decision && comparison && (
                    <span className="mt-2 block text-sm font-normal text-[var(--b-text-secondary)]">
                      {comparison}
                    </span>
                  )}
                </th>
                <td className="py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {item.features ? (
                      <ul className="m-0 grid gap-x-6 gap-y-1 ps-4 md:grid-cols-2">
                        {item.features.map((feature) => (
                          <li key={feature} className="list-disc">
                            {feature}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      summary
                    )}
                    {app.source && (
                      <a className={link} href={app.source}>
                        {t("store.source")}{" "}
                        <IconArrowUpRight size={16} aria-hidden />
                      </a>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {apps.map((app) => {
        const tasks = page.tasks.filter(
          ({ mod }) => mod.app === app.id && mod.id !== highlight?.id,
        );
        return tasks.length ? (
          <Shelf
            key={app.id}
            title={app.name + " · " + t("guides.mods")}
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
            {page.choice && app === primary && (
              <div className="max-w-[72ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
                <p className="m-0">{customizationLabel(app.name)}</p>
                <blockquote className="mt-2 mb-0 select-all border-s-2 border-[var(--b-border-default)] ps-4 text-[var(--b-text-primary)]">
                  “{page.choice.prompt}”
                </blockquote>
              </div>
            )}
            <ModRows
              list={tasks.map((task) => task.mod)}
              summaries={Object.fromEntries(
                tasks.map((task) => [task.mod.id, task.summary]),
              )}
            />
          </Shelf>
        ) : null;
      })}
      {related.length > 0 && (
        <Shelf title={t("store.explore")}>
          <GuideLinks list={related} />
        </Shelf>
      )}
    </>
  );
}

export function StoreAlternatives({ page }: { page: Page }) {
  const path = useStorePath();
  const guide = alternatives.find((item) => item.path === page.path);
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <Link
            className={link + " self-start"}
            to={path(guide ? alternativesPath : "/apps")}
          >
            <IconArrowLeft size={16} aria-hidden className="rtl:rotate-180" />
            {guide ? page.hub : page.appsLabel}
          </Link>
          {guide ? <Guide guide={guide} page={page} /> : <Hub page={page} />}
        </GridInner>
      </PageSection>
      <StoreDisclaimer />
    </div>
  );
}
