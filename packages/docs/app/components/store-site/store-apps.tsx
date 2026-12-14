import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconSearch,
} from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { Button } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { type App, apps } from "./store-content";
import { StoreMods } from "./store-mods";
import { storeDetailPath } from "./store-site-flag";

const asset = "/store-preview";
const features = {
  excalidraw: "from-[#e8e6ff] to-[#b7b0ff] text-[#262054]",
  t3: "from-[#41247a] to-[#9470ed] text-white",
  figcraft: "from-[#d2f7ed] to-[#86d6e4] text-[#133950]",
  mermaid: "from-[#502145] to-[#aa4481] text-white",
  stackedit: "from-[#ffeacd] to-[#f8b797] text-[#492018]",
  photocraft: "from-[#09343e] to-[#168283] text-white",
};
const featured = Object.keys(features);
const galleries = new Set(["t3", "excalidraw", "photocraft", "figcraft"]);
const title =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
const muted = "m-0 text-[15px] leading-[1.45] text-[var(--b-text-secondary)]";
const panel =
  "flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const tile =
  "group flex min-w-0 cursor-pointer gap-4 text-[var(--b-text-primary)] no-underline hover:no-underline";

function Icon({ app }: { app: App }) {
  return (
    <img
      loading="lazy"
      decoding="async"
      src={asset + "/icons/" + app.icon}
      width={42}
      height={42}
      alt=""
      className="size-[42px] shrink-0 rounded-[10px] object-contain"
    />
  );
}

function AppCard({ app, large = false }: { app: App; large?: boolean }) {
  const t = useT();
  const { locale } = useLocale();
  const to = storeDetailPath(
    sitePathForLocale("/apps/store/" + app.id, locale),
  );
  if (large)
    return (
      <Link
        to={to}
        className={`group relative grid min-h-[225px] cursor-pointer grid-cols-[46%_54%] overflow-hidden rounded-2xl bg-linear-to-br no-underline hover:no-underline ${features[app.id as keyof typeof features]}`}
      >
        <div className="flex flex-col items-start gap-3 p-[clamp(16px,2vw,30px)] pr-2">
          <h3 className="m-0 text-[clamp(20px,2.2vw,32px)] font-semibold tracking-[-0.04em] leading-tight">
            {app.name}
          </h3>
          <p className="m-0 mb-3 text-[15px] leading-snug text-pretty">
            {t(`store.summaries.${app.id}`)}
          </p>
          <span className="mt-auto inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#19203b]">
            {t("store.view")} <IconArrowUpRight size={15} aria-hidden />
          </span>
        </div>
        <div className="relative mt-7">
          <img
            loading="lazy"
            decoding="async"
            src={asset + "/apps/" + app.id + ".webp"}
            alt=""
            className="absolute inset-0 size-full rounded-tl-lg object-cover object-left-top shadow-xl motion-safe:transition-transform motion-safe:duration-300 group-hover:translate-y-[-3px]"
          />
        </div>
      </Link>
    );
  return (
    <Link
      to={to}
      className={
        tile + " rounded-xl p-3 transition-colors hover:bg-[var(--b-bg-raised)]"
      }
    >
      <div className="flex items-start gap-3">
        <Icon app={app} />
        <div className="min-w-0">
          <h3 className="m-0 mb-1 text-[18px] font-medium leading-tight tracking-[-0.02em]">
            {app.name}
          </h3>
          <p className={muted}>{t(`store.summaries.${app.id}`)}</p>
        </div>
      </div>
    </Link>
  );
}

export function AppGrid() {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {featured
        .map((id) => apps.find((app) => app.id === id))
        .map((app) => app && <AppCard key={app.id} app={app} large />)}
    </div>
  );
}

export function StoreApps() {
  const { locale } = useLocale();
  const t = useT();
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const results = apps
    .filter((app) =>
      term
        ? [app.name, t(`store.summaries.${app.id}`), app.category]
            .join(" ")
            .toLowerCase()
            .includes(term)
        : !featured.includes(app.id),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="m-0 mb-3 text-[length:var(--b-hero-title-size)] tracking-[-0.04em] leading-tight font-medium">
                {t("store.apps")}
              </h1>
              <p className={muted}>
                {t("store.intro", { total: apps.length })}
              </p>
            </div>
            <label className="flex w-full items-center gap-3 rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 py-3 focus-within:ring-2 sm:w-[320px]">
              <IconSearch size={20} aria-hidden />
              <input
                aria-label={t("store.search")}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t("store.search")}
                className="w-full border-0 bg-transparent text-base outline-none"
              />
            </label>
          </div>
          {!term && <AppGrid />}
        </GridInner>
      </PageSection>
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <h2 aria-live="polite" className={title}>
            {term
              ? t("store.results") + " · " + results.length
              : t("store.more")}
          </h2>
          {results.length ? (
            <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
              {results.map((a) => (
                <AppCard key={a.id} app={a} />
              ))}
            </div>
          ) : (
            <button
              className="cursor-pointer self-start bg-transparent underline"
              onClick={() => setQuery("")}
            >
              {t("store.clear")}
            </button>
          )}
        </GridInner>
      </PageSection>
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <h2 className={title}>{t("store.make")}</h2>
          <p className={muted}>
            {t("store.templates")} · <a href="/apps/mail">Mail</a>,{" "}
            <a href="/apps/calendar">Calendar</a>,{" "}
            <a href="/apps/content">Content</a>,{" "}
            <a href="/apps/design">Design</a>.
          </p>
          <Link
            to={sitePathForLocale("/framework", locale)}
            className="self-start underline"
          >
            {t("store.begin")}
          </Link>
        </GridInner>
      </PageSection>
    </div>
  );
}

export function AppDetail({ app }: { app: App }) {
  const { locale } = useLocale();
  const t = useT();

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <Link
            className="inline-flex items-center gap-2 self-start text-sm"
            to={sitePathForLocale("/apps", locale)}
          >
            <IconArrowLeft size={16} />
            {t("store.all")}
          </Link>
          <div className="flex items-center gap-4">
            <Icon app={app} />
            <h1 className="m-0 text-[length:var(--b-hero-title-size)] font-medium leading-tight tracking-[-0.035em]">
              {app.name}
            </h1>
          </div>
          <p className="m-0 text-xl">{t(`store.summaries.${app.id}`)}</p>
          <p className={muted}>
            {app.category} ·{" "}
            {app.version
              ? t("store.desktop") + " · " + app.version
              : app.url
                ? t("store.web")
                : app.id === "t3"
                  ? t("store.desktop")
                  : t("store.project")}
          </p>
          <div className="flex flex-wrap items-center gap-6">
            {app.url ? (
              <Button href={app.url} variant="cta">
                {t("store.open", { app: app.name })}
              </Button>
            ) : app.version || app.id === "t3" ? (
              <Button
                href={sitePathForLocale("/download", locale)}
                variant="cta"
                icon={null}
              >
                {t("store.get")}
              </Button>
            ) : null}
            <a className="inline-flex gap-2 items-center" href={app.source}>
              {t("store.source")} <IconArrowUpRight size={16} />
            </a>
          </div>
          {app.id !== "solidcraft" && app.id !== "squoosh" && (
            <div className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-3">
              {(galleries.has(app.id) ? ["", "-2"] : [""]).map((suffix) => (
                <img
                  key={app.id + suffix}
                  loading="lazy"
                  decoding="async"
                  src={asset + "/apps/" + app.id + suffix + ".webp"}
                  alt={app.name}
                  className="max-h-[64vh] w-auto max-w-[94%] shrink-0 snap-start self-start rounded-xl border border-solid border-[var(--b-border-subtle)] object-contain"
                />
              ))}
            </div>
          )}
          {app.id === "t3" && <StoreMods />}
          <h2 className={title}>{t("store.explore")}</h2>
          <div className="grid gap-6 md:grid-cols-3">
            {apps
              .filter((a) => a.id !== app.id)
              .sort(
                (a, b) =>
                  Number(b.category === app.category) -
                  Number(a.category === app.category),
              )
              .slice(0, 3)
              .map((a) => (
                <AppCard key={a.id} app={a} />
              ))}
          </div>
        </GridInner>
      </PageSection>
    </div>
  );
}
