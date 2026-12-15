import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconArrowLeft,
  IconChevronLeft,
  IconChevronRight,
  IconArrowUpRight,
  IconSearch,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { Button } from "../website-redesign/ds/button";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import {
  type App,
  type AppGroupId,
  appScreenshots,
  apps,
  appsInGroup,
} from "./store-content";
import { ModTile, ModsBrowser, StoreMods, mods } from "./store-mods";
import { storeDetailPath } from "./store-site-flag";
import {
  AppRow,
  PromoTile,
  Shelf,
  rowGrid,
  tileGrid,
  tint,
} from "./store-tiles";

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
const gallery = [...apps].sort((a, b) => {
  const rank = (app: App) =>
    featured.includes(app.id) ? featured.indexOf(app.id) : featured.length;
  return rank(a) - rank(b);
});
const palettes = Object.values(features);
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

function AppCard({
  app,
  large = false,
  palette,
}: {
  app: App;
  large?: boolean;
  palette?: string | undefined;
}) {
  const t = useT();
  const { locale } = useLocale();
  const to = storeDetailPath(
    sitePathForLocale("/apps/store/" + app.id, locale),
  );
  const shots = appScreenshots(app);
  if (large)
    return (
      <Link
        to={to}
        className={`group relative grid h-full min-h-[225px] snap-start cursor-pointer grid-cols-[46%_54%] overflow-hidden rounded-2xl bg-linear-to-br no-underline hover:no-underline ${palette ?? features[app.id as keyof typeof features]}`}
      >
        <div className="flex min-w-0 flex-col items-start gap-3 p-[clamp(16px,2vw,30px)] pr-2">
          <h3 className="m-0 [overflow-wrap:anywhere] text-[clamp(20px,2.2vw,32px)] font-semibold tracking-[-0.04em] leading-tight">
            {app.name}
          </h3>
          <p className="m-0 mb-3 text-[15px] leading-snug text-pretty">
            {t(`store.summaries.${app.id}`)}
          </p>
          <span className="mt-auto inline-flex items-center gap-1 rounded-full bg-white px-4 py-2 text-sm font-medium text-[#19203b]">
            {t("store.view")} <IconArrowUpRight size={15} aria-hidden />
          </span>
        </div>
        {shots[0] ? (
          <div className="relative mt-7">
            <img
              loading="lazy"
              decoding="async"
              src={shots[0].src}
              width={shots[0].width}
              height={shots[0].height}
              alt=""
              className="absolute inset-0 size-full rounded-tl-lg object-cover object-left-top shadow-xl motion-safe:transition-transform motion-safe:duration-300 group-hover:translate-y-[-3px]"
            />
          </div>
        ) : (
          <img
            src={asset + "/icons/" + app.icon}
            width={144}
            height={144}
            alt=""
            loading="lazy"
            decoding="async"
            className="aspect-square w-2/3 max-w-36 place-self-center object-contain drop-shadow-xl"
          />
        )}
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

export function AppCarousel() {
  const t = useT();
  const rail = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  useEffect(() => {
    const node = rail.current;
    if (!node) return;
    function update() {
      if (!node) return;
      const offset = Math.abs(node.scrollLeft);
      setAtStart(offset < 1);
      setAtEnd(offset + node.clientWidth >= node.scrollWidth - 1);
    }
    const resize = new ResizeObserver(update);
    resize.observe(node);
    node.addEventListener("scroll", update);
    return () => {
      resize.disconnect();
      node.removeEventListener("scroll", update);
    };
  }, []);
  function move(direction: number) {
    const node = rail.current;
    if (!node) return;
    const first = node.children.item(0);
    const next = node.children.item(2);
    if (!first || !next) return;
    const step =
      next.getBoundingClientRect().left - first.getBoundingClientRect().left;
    node.scrollBy({ left: direction * step });
  }
  const control =
    "grid size-10 cursor-pointer place-items-center rounded-full border border-solid border-[var(--b-border-default)] bg-transparent text-[var(--b-text-primary)] hover:bg-[var(--b-bg-raised)] disabled:cursor-default disabled:opacity-30";
  return (
    <div className="min-w-0">
      <div
        ref={rail}
        className="grid snap-x snap-mandatory auto-cols-[88%] grid-flow-col grid-rows-2 gap-4 overflow-x-auto overscroll-x-contain py-1 motion-safe:scroll-smooth sm:auto-cols-[62%] lg:auto-cols-[44%] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {gallery.map((app, index) => (
          <AppCard
            key={app.id}
            app={app}
            large
            palette={palettes[index % palettes.length]}
          />
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button
          className={control}
          type="button"
          aria-label={t("docs.previous")}
          disabled={atStart}
          onClick={() => move(-1)}
        >
          <IconChevronLeft className="rtl:rotate-180" size={20} aria-hidden />
        </button>
        <button
          className={control}
          type="button"
          aria-label={t("docs.next")}
          disabled={atEnd}
          onClick={() => move(1)}
        >
          <IconChevronRight className="rtl:rotate-180" size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}
const tabs = ["discover", "apps", "mods"] as const;
type Tab = (typeof tabs)[number];
const promoRows: [string[], string[]] = [
  ["t3", "figcraft", "excalidraw"],
  ["photocraft", "mermaid", "stackedit"],
];
const groupIds: AppGroupId[] = ["creative", "productivity", "develop"];

function byId(ids: string[]) {
  return ids.flatMap((id) => apps.find((app) => app.id === id) ?? []);
}

function PromoRow({ ids }: { ids: string[] }) {
  return (
    <div className={tileGrid}>
      {byId(ids).map((app, index) => (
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
        "merge-review-draft-tray",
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
      {list.map((app, index) => (
        <AppRow key={app.id} app={app} index={index} />
      ))}
    </div>
  );
}

export function StoreApps() {
  const { locale } = useLocale();
  const t = useT();
  const [query, setQuery] = useState("");
  const [params, setParams] = useSearchParams();
  const tab = tabs.find((id) => id === params.get("tab")) ?? "discover";
  function setTab(next: Tab) {
    const updated = new URLSearchParams(params);
    updated.delete("mod");
    updated.delete("app");
    if (next === "discover") updated.delete("tab");
    else updated.set("tab", next);
    setQuery("");
    setParams(updated, { preventScrollReset: true });
  }
  const term = query.trim().toLowerCase();
  const results = apps
    .filter((app) =>
      [app.name, t(`store.summaries.${app.id}`), app.category]
        .join(" ")
        .toLowerCase()
        .includes(term),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
  const unfeatured = apps.filter((app) => !promoRows.flat().includes(app.id));
  const unpromoted = apps.filter((app) => !promoRows[0].includes(app.id));
  const labels: Record<Tab, string> = {
    discover: t("store.discover"),
    apps: t("store.apps"),
    mods: t("guides.mods"),
  };
  const groupTitle: Record<AppGroupId, string> = {
    creative: t("store.creative"),
    productivity: t("store.productivity"),
    develop: t("store.develop"),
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
            {term && tab !== "mods" ? (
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
                  <PromoRow ids={promoRows.at(0) ?? []} />
                </Shelf>
                <Shelf
                  title={t("store.creative")}
                  onSeeAll={() => setTab("apps")}
                >
                  <AppRows
                    list={appsInGroup("creative", unfeatured).slice(0, 6)}
                  />
                </Shelf>
                <Shelf
                  title={t("store.modsShelf")}
                  onSeeAll={() => setTab("mods")}
                >
                  <ModTiles />
                </Shelf>
                <PromoRow ids={promoRows.at(1) ?? []} />
                {groupIds.slice(1).map((id) => (
                  <Shelf
                    key={id}
                    title={groupTitle[id]}
                    onSeeAll={() => setTab("apps")}
                  >
                    <AppRows list={appsInGroup(id, unfeatured).slice(0, 6)} />
                  </Shelf>
                ))}
              </>
            ) : tab === "apps" ? (
              <>
                <PromoRow ids={promoRows[0]} />
                {groupIds.map((id) => (
                  <Shelf key={id} title={groupTitle[id]}>
                    <AppRows list={appsInGroup(id, unpromoted)} />
                  </Shelf>
                ))}
              </>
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
  const shots = appScreenshots(app);

  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <Link
            className="inline-flex items-center gap-2 self-start text-sm"
            to={storeDetailPath(sitePathForLocale("/apps", locale))}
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
