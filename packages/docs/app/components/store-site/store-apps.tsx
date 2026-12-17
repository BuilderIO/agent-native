import { useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconSearch,
} from "@tabler/icons-react";
import { Link, useSearchParams } from "react-router";

import { Button } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  type App,
  appGroups,
  categoryPromos,
  featuredApps,
  firstPartyNames,
  morePicks,
  groupForApp,
  relatedApps,
  appScreenshots,
  apps,
  appsInGroup,
} from "./store-content";
import { ModTile, ModsBrowser, StoreMods, mods } from "./store-mods";
import { OpenInApp } from "./store-open";
import { useStorePath } from "./store-site-flag";
import {
  AppIcon,
  AppRow,
  PromoTile,
  Shelf,
  rowGrid,
  tileGrid,
  tint,
} from "./store-tiles";

const title =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
const muted = "m-0 text-[15px] leading-[1.45] text-[var(--b-text-secondary)]";
const panel =
  "flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const tabs = ["discover", "apps", "mods"] as const;
type Tab = (typeof tabs)[number];
function PromoRow({ list }: { list: App[] }) {
  return (
    <div className={tileGrid}>
      {list.map((app, index) => (
        <PromoTile key={app.id} app={app} tintClass={tint(index)} />
      ))}
    </div>
  );
}

function ModTiles() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[
        "simple-sidebar",
        "mail-priority-inbox",
        "calendar-conflict-preview",
        "excalidraw-code-window",
      ]
        .flatMap((id) => mods.find((mod) => mod.id === id) ?? [])
        .map((mod, index) => (
          <ModTile key={mod.id} mod={mod} index={index} />
        ))}
    </div>
  );
}

function AppRows({ list }: { list: App[] }) {
  return (
    <div className={rowGrid}>
      {list.map((app) => (
        <AppRow key={app.id} app={app} />
      ))}
    </div>
  );
}

export function StoreApps() {
  const storePath = useStorePath();
  const t = useT();
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((id) => id === params.get("tab")) ?? "discover";
  const query = params.get("q") ?? "";
  const category =
    tab === "apps"
      ? appGroups.find(({ id }) => id === params.get("category"))?.id
      : undefined;
  function setQuery(value: string) {
    const updated = new URLSearchParams(params);
    if (value) updated.set("q", value);
    else updated.delete("q");
    setParams(updated, { replace: true, preventScrollReset: true });
  }
  function setTab(next: Tab) {
    const updated = new URLSearchParams(params);
    updated.delete("mod");
    updated.delete("app");
    if (next === "discover") updated.delete("tab");
    else updated.set("tab", next);
    updated.delete("q");
    updated.delete("category");
    setParams(updated, { preventScrollReset: true });
  }
  const term = query.trim().toLowerCase();
  const results = (category ? appsInGroup(category) : apps)
    .filter((app) =>
      [
        app.name,
        t(`store.summaries.${app.id}`),
        app.category,
        t(`store.${groupForApp(app)}`),
      ]
        .join(" ")
        .toLowerCase()
        .includes(term),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const discoverRows = apps.filter(
    (app) =>
      app.id === "t3" ||
      (!featuredApps.includes(app) && !morePicks.includes(app)),
  );
  const labels: Record<Tab, string> = {
    discover: t("store.discover"),
    apps: t("store.apps"),
    mods: t("guides.mods"),
  };
  function onKeyDown(event: React.KeyboardEvent, index: number) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    const next = tabs.at((index + step + tabs.length) % tabs.length);
    if (!next) return;
    setTab(next);
    document.getElementById("store-tab-" + next)?.focus();
  }
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <h1 className="m-0 mb-3 text-[length:var(--b-hero-title-size)] tracking-[-0.04em] leading-tight font-medium">
                {t("store.storeName")}
              </h1>
              <p className={muted}>{t("store.intro")}</p>
            </div>
            {tab !== "mods" && (
              <div className="flex max-w-full flex-wrap items-center gap-3">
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
                {tab === "discover" && !query ? (
                  <OpenInApp type="discover" />
                ) : (
                  <OpenInApp type="apps" category={category} query={query} />
                )}
              </div>
            )}
          </div>
          <div
            role="tablist"
            aria-label={t("store.storeName")}
            className="flex gap-1 overflow-x-auto border-0 border-b border-solid border-[var(--b-border-default)] [scrollbar-width:none]"
          >
            {tabs.map((id, index) => (
              <button
                key={id}
                id={"store-tab-" + id}
                role="tab"
                type="button"
                aria-selected={tab === id}
                aria-controls="store-tabpanel"
                tabIndex={tab === id ? 0 : -1}
                onClick={() => setTab(id)}
                onKeyDown={(event) => onKeyDown(event, index)}
                className={
                  "-mb-px cursor-pointer whitespace-nowrap border-0 border-b-2 border-solid bg-transparent px-4 py-3 text-[15px] font-medium " +
                  (tab === id
                    ? "border-[var(--b-text-primary)] text-[var(--b-text-primary)]"
                    : "border-transparent text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]")
                }
              >
                {labels[id]}
              </button>
            ))}
          </div>
          <div
            id="store-tabpanel"
            role="tabpanel"
            aria-labelledby={"store-tab-" + tab}
            className="flex flex-col gap-10"
          >
            {category && (
              <div className="flex items-center gap-4">
                <h2 className={title}>{t(`store.${category}`)}</h2>
                <button
                  type="button"
                  className="cursor-pointer bg-transparent underline"
                  onClick={() => setTab("apps")}
                >
                  {t("store.all")}
                </button>
              </div>
            )}
            {(term || category) && tab !== "mods" ? (
              <section className="flex flex-col gap-4">
                <h2 aria-live="polite" className={title}>
                  {t("store.results") + " · " + results.length}
                </h2>
                {results.length ? (
                  <AppRows list={results} />
                ) : (
                  <button
                    className="cursor-pointer self-start bg-transparent underline"
                    onClick={() => setQuery("")}
                  >
                    {t("store.clear")}
                  </button>
                )}
              </section>
            ) : tab === "discover" ? (
              <>
                <Shelf title={t("store.featured")}>
                  <PromoRow list={featuredApps} />
                </Shelf>
                <Shelf title={t("store.communication")}>
                  <AppRows list={appsInGroup("communication", discoverRows)} />
                </Shelf>
                <Shelf
                  title={t("store.modsShelf")}
                  onSeeAll={() => setTab("mods")}
                >
                  <ModTiles />
                </Shelf>
                <PromoRow list={morePicks} />
                {appGroups.slice(1).map(({ id }) => (
                  <Shelf
                    key={id}
                    title={t(`store.${id}`)}
                    onSeeAll={
                      appsInGroup(id, discoverRows).length > 6
                        ? () => setTab("apps")
                        : undefined
                    }
                  >
                    <AppRows list={appsInGroup(id, discoverRows).slice(0, 6)} />
                  </Shelf>
                ))}
              </>
            ) : tab === "apps" ? (
              appGroups.map(({ id }) => {
                const promos =
                  id === "develop" || id === "creative"
                    ? categoryPromos[id]
                    : [];
                const rows = appsInGroup(id).filter(
                  (app) => !promos.includes(app),
                );
                return (
                  <Shelf key={id} title={t(`store.${id}`)}>
                    {promos.length > 0 && <PromoRow list={promos} />}
                    <AppRows list={rows} />
                  </Shelf>
                );
              })
            ) : (
              <ModsBrowser />
            )}
          </div>
        </GridInner>
      </PageSection>
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <h2 className={title}>{t("store.make")}</h2>
          <p className={muted}>
            {t("store.templates")} ·{" "}
            <a href="/apps/mail">{firstPartyNames.mail}</a>,{" "}
            <a href="/apps/calendar">{firstPartyNames.calendar}</a>,{" "}
            <a href="/apps/content">{firstPartyNames.content}</a>,{" "}
            <a href="/apps/design">{firstPartyNames.design}</a>.
          </p>
          <Link to={storePath("/framework")} className="self-start underline">
            {t("store.begin")}
          </Link>
        </GridInner>
      </PageSection>
    </div>
  );
}

export function AppDetail({ app }: { app: App }) {
  const storePath = useStorePath();
  const t = useT();
  const shots = appScreenshots(app);
  const isDesktopApp = !app.url && app.availability !== "source";

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link
              className="inline-flex items-center gap-2 text-sm"
              to={storePath("/apps")}
            >
              <IconArrowLeft size={16} />
              {t("store.all")}
            </Link>
            {!app.availability && <OpenInApp type="app" id={app.id} />}
          </div>
          <div className="flex items-center gap-4">
            <AppIcon app={app} size={56} />
            <h1 className="min-w-0 [overflow-wrap:anywhere] m-0 text-[length:var(--b-hero-title-size)] font-medium leading-tight tracking-[-0.035em]">
              {app.name}
            </h1>
          </div>
          <p className="m-0 text-xl">{t(`store.summaries.${app.id}`)}</p>
          <p className={muted}>
            {t(`store.${groupForApp(app)}`)} ·{" "}
            {app.version
              ? t("store.desktop") + " · " + app.version
              : app.url
                ? t("store.web")
                : isDesktopApp
                  ? t("store.desktop")
                  : t("store.project")}
          </p>
          <div className="flex flex-wrap items-center gap-6">
            {app.url.startsWith("/") ? (
              <Button href={storePath(app.url)} variant="cta">
                {t("store.view")}
              </Button>
            ) : app.url ? (
              <Button href={app.url} variant="cta">
                {t("store.open", { app: app.name })}
              </Button>
            ) : app.version || isDesktopApp ? (
              <Button href={storePath("/download")} variant="cta" icon={null}>
                {t("store.get")}
              </Button>
            ) : null}
            {app.source && (
              <a className="inline-flex gap-2 items-center" href={app.source}>
                {t("store.source")} <IconArrowUpRight size={16} />
              </a>
            )}
          </div>
          {shots.length > 0 && (
            <div
              className={
                "grid gap-5 " +
                (shots.length > 1 ? "md:grid-cols-2" : "max-w-[960px]")
              }
            >
              {shots.map((shot, index) => (
                <img
                  key={shot.src}
                  loading="lazy"
                  decoding="async"
                  src={shot.src}
                  width={shot.width}
                  height={shot.height}
                  style={{ aspectRatio: `${shot.width} / ${shot.height}` }}
                  alt={
                    shots.length > 1
                      ? `${app.name} ${index + 1}/${shots.length}`
                      : app.name
                  }
                  className="h-auto w-full rounded-xl border border-solid border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] object-contain"
                />
              ))}
            </div>
          )}
          <StoreMods appId={app.id} />
          <h2 className={title}>{t("store.explore")}</h2>
          <PromoRow list={relatedApps(app)} />
        </GridInner>
      </PageSection>
    </div>
  );
}
