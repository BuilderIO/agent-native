import { useT } from "@agent-native/core/client/i18n";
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
import type { comparisonPage } from "./store-comparison";
import { appGroups, groupForApp, isLinuxOnly } from "./store-content";
import { ModRows } from "./store-mods";
import { modsForApp } from "./store-mods-data";
import { OpenInApp } from "./store-open";
import { MacDownload } from "./store-parts";
import { useStorePath } from "./store-site-flag";
import { AppIcon, FeatureCard, Shelf, tint } from "./store-tiles";

type Page = ReturnType<typeof comparisonPage>;
const panel =
  "flex flex-col gap-8 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const title =
  "m-0 text-balance text-[clamp(2rem,4vw,3.75rem)] leading-[1.06] font-medium tracking-[-0.04em] [overflow-wrap:anywhere]";
const body =
  "m-0 max-w-[56ch] text-pretty text-lg leading-relaxed text-[var(--b-text-secondary)]";
const link =
  "inline-flex items-center gap-2 text-sm font-medium text-[var(--b-text-primary)] hover:underline underline-offset-4";

function GuideLinks({ list }: { list: Comparison[] }) {
  const path = useStorePath();
  return (
    <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((guide) => (
        <Link
          key={guide.slug}
          className="group flex min-w-0 items-center gap-3 rounded-xl p-3 text-[var(--b-text-primary)] no-underline hover:bg-[var(--b-bg-raised)] hover:no-underline"
          to={path(guide.path)}
        >
          <AppIcon app={guide.apps[0]} size={44} />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{guide.name}</span>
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
        {alternatives
          .slice(0, 2)
          .map(({ slug, name, apps, shot, path: href }) => (
            <FeatureCard
              key={slug}
              name={name}
              art={apps[0].id}
              action={t("alternatives.compare")}
              image={shot.src}
              summary={apps[0].name}
              to={path(href)}
            />
          ))}
      </div>
      {appGroups.map((group) => {
        const list = alternatives
          .slice(2)
          .filter((guide) => groupForApp(guide.apps[0]) === group.id);
        return list.length ? (
          <Shelf key={group.id} title={t(`store.${group.id}`)}>
            <GuideLinks list={list} />
          </Shelf>
        ) : null;
      })}
    </>
  );
}

function Guide({ guide, page }: { guide: Comparison; page: Page }) {
  const path = useStorePath();
  const t = useT();
  const primary = guide.apps[0];
  const first = page.items.at(0);
  if (!first) throw new Error("Missing comparison items for " + guide.slug);
  const related = alternatives
    .filter(
      (entry) =>
        entry !== guide && groupForApp(entry.apps[0]) === groupForApp(primary),
    )
    .slice(0, 3);
  return (
    <>
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-5">
          <h1 className={title}>{page.title}</h1>
          <p className={body}>{page.description}</p>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
            <OpenInApp type="app" id={primary.id} />
            <Link className={link} to={path("/download")}>
              {isLinuxOnly(primary.id)
                ? t("downloadPage.platforms.linux.primary")
                : t("store.download")}{" "}
              <IconArrowRight
                size={16}
                aria-hidden
                className="rtl:rotate-180"
              />
            </Link>
          </div>
        </div>
        <Link
          to={path(first.path)}
          className={
            "block rounded-2xl bg-linear-to-br p-[6%] " +
            tint(appGroups.findIndex((g) => g.id === groupForApp(primary)))
          }
        >
          <img
            {...page.shot}
            loading="lazy"
            decoding="async"
            className="block h-auto w-full rounded-lg shadow-xl"
            alt={primary.name}
          />
        </Link>
      </div>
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
          {guide.apps.map((app, i) => {
            const item = page.items.at(i);
            if (!item) throw new Error("Missing comparison item for " + app.id);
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
                      item.description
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
      {guide.apps.map((app) => {
        const mods = modsForApp(app.id);
        return mods.length ? (
          <Shelf key={app.id} title={app.name + " · " + t("guides.mods")}>
            <ModRows list={mods} />
          </Shelf>
        ) : null;
      })}
      <div
        className={
          "grid gap-6 border-t border-[var(--b-border-subtle)] pt-8 " +
          (page.questions.length === 3 ? "md:grid-cols-3" : "md:grid-cols-2")
        }
      >
        {page.questions.map(({ q, a }) => (
          <section key={q}>
            <h2 className="m-0 mb-3 text-lg leading-tight font-medium tracking-tight">
              {q}
            </h2>
            <p className="m-0 text-base leading-relaxed text-[var(--b-text-secondary)]">
              {a}
            </p>
          </section>
        ))}
      </div>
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
    </div>
  );
}
