import { useT } from "@agent-native/core/client/i18n";
import {
  Command,
  CommandInput,
  CommandEmpty,
  CommandItem,
  CommandList,
} from "@agent-native/toolkit/ui/command";
import {
  IconArrowRight,
  IconChevronDown,
  IconCheck,
} from "@tabler/icons-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { useShellSettled } from "../../shell-ready";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { notPlainlyOpenSource } from "./store-comparison";
import {
  type AppGroupId,
  apps,
  isLinuxOnly,
  isReleased,
  supportsLargeCards,
} from "./store-content";
import { listingCopy, listingText } from "./store-listing-copy";
import { ModCloseUp } from "./store-mod-detail";
import { modArtwork, modDetail } from "./store-mod-details";
import { hostApp, installCommand } from "./store-mod-hosts";
import { useModCopy } from "./store-mods-copy";
import {
  type Mod,
  type ModAppId,
  modAppIds,
  everydayMods,
  featuredMods,
  illustratedMods,
  isReleasedMod,
  modImage,
  modCardPoster,
  modPoster,
  modVideo,
  modIcon,
  mods,
  modsForApp,
} from "./store-mods-data";
import { MakeModAction } from "./store-open";
import { modHref, modsHub } from "./store-pages";
import { themedTiles, tint, type TileTheme } from "./store-palettes";
import { ClipCredit } from "./store-picture-credit";
import { Rail } from "./store-rail";
import { isModNameMatch, matchesSearch, useModSearch } from "./store-search";
import { highlightMod } from "./store-section-nav";
import { useModShelf, useModShelves } from "./store-shelf";
import { useStorePath } from "./store-site-flag";
import {
  AppIcon,
  CornerBadge,
  FeatureCard,
  promoGrid,
  rowGrid,
  Shelf,
} from "./store-tiles";
import { StoreVideo } from "./store-video";

const t3 = apps.find((app) => app.id === "t3");

function useAppName() {
  const copy = useModCopy();
  return (id: ModAppId) =>
    id === "t3" ? (t3?.name ?? "T3 Code") : copy.appName(id);
}

function AppBadge({ app, size }: { app: ModAppId; size: number }) {
  if (app === "hyperframes")
    return (
      <img
        loading="lazy"
        decoding="async"
        src="/store-preview/icons/app-hyperframes.png"
        width={size}
        height={size}
        alt=""
        className="shrink-0 rounded-[22%] object-contain"
        style={{ width: size, height: size }}
      />
    );
  const host = hostApp(app);
  return host ? <AppIcon app={host} size={size} /> : null;
}

function ModTile({ mod, theme }: { mod: Mod; theme: TileTheme }) {
  const path = useStorePath();
  const copy = useModCopy();
  const t = useT();
  const image = modCardPoster(mod);
  const detail = modArtwork(mod);
  return image ? (
    <FeatureCard
      to={modHref(path, mod)}
      theme={theme}
      name={copy.name(mod.id)}
      summary={copy.summary(mod.id)}
      action={t("store.viewMod")}
      image={image}
      video={modVideo(mod)}
      {...("width" in mod ? { dimensions: mod } : {})}
      closeUp={detail && <ModCloseUp detail={detail} />}
      badge={<AppBadge app={mod.app} size={36} />}
    />
  ) : null;
}

export function DiscoverMods({ previous }: { previous: readonly TileTheme[] }) {
  const { picks, rows } = useModShelf(mods, everydayMods, true);
  return (
    <>
      {picks.length > 0 && <ModPromoGrid list={picks} previous={previous} />}
      {rows.length > 0 && <ModRows list={rows} showApp scroll />}
    </>
  );
}

// Mods that ship a visual promo tile: curated picks, mods with rich artwork,
// and packaged mods with a real capture. Everything else stays a compact row.
const extraPromos: ReadonlySet<string> = new Set(["dbeaver-copy-mermaid"]);
export function isPromoMod(mod: Mod) {
  if (!supportsLargeCards(mod.app) || !modImage(mod)) return false;
  return (
    illustratedMods.includes(mod) ||
    extraPromos.has(mod.id) ||
    "openApp" in mod ||
    !!modArtwork(mod) ||
    !!modDetail(mod)
  );
}

export function ModPromoGrid({
  list,
  previous,
}: {
  list: readonly Mod[];
  previous?: readonly TileTheme[] | undefined;
}) {
  return <ModTileGrid tiles={themedTiles(list, previous)} />;
}

function ModTileGrid({ tiles }: { tiles: { item: Mod; theme: TileTheme }[] }) {
  return (
    <div className={promoGrid}>
      {tiles.map(({ item: mod, theme }) => (
        <div
          key={mod.id}
          id={"mod-" + mod.id}
          className="scroll-mt-36 rounded-2xl outline-offset-4 data-[highlighted=true]:outline-2 data-[highlighted=true]:outline-[var(--b-text-primary)] data-[highlighted=true]:outline-solid"
        >
          <ModTile mod={mod} theme={theme} />
        </div>
      ))}
    </div>
  );
}

/** Keep the playback control outside the link that opens the mod. */
export function ModPreviewLink({
  mod,
  to,
  className,
  label,
  children,
  thumbnails = true,
}: {
  mod: Mod;
  to: string;
  className: string;
  label: string;
  children: ReactNode;
  thumbnails?: boolean | undefined;
}) {
  const id = "mod-" + mod.id;
  if (!thumbnails || !modVideo(mod))
    return (
      <Link data-an-prefetch="viewport" id={id} to={to} className={className}>
        {children}
      </Link>
    );
  return (
    <div id={id} className={`relative group ${className}`}>
      <Link
        data-an-prefetch="viewport"
        to={to}
        aria-label={label}
        className="absolute inset-0 z-10 rounded-[inherit]"
      />
      {children}
    </div>
  );
}

export function ModPreview({
  mod,
  children,
}: {
  mod: Mod;
  children: ReactNode;
}) {
  const clip = modVideo(mod);
  const poster = modCardPoster(mod);
  return clip && poster ? (
    <StoreVideo clip={clip} poster={poster} alt="" />
  ) : (
    children
  );
}

export function ModRows({
  list,
  summaries,
  thumbnails,
  showApp,
  scroll,
}: {
  list: readonly Mod[];
  summaries?: Record<string, string>;
  thumbnails?: boolean;
  showApp?: boolean;
  scroll?: boolean;
}) {
  const path = useStorePath();
  const copy = useModCopy();
  const appName = useAppName();
  const rows = list.map((mod) => (
    <ModPreviewLink
      mod={mod}
      label={copy.name(mod.id)}
      thumbnails={!!thumbnails}
      key={mod.id}
      to={modHref(path, mod)}
      className="flex min-w-0 scroll-mt-36 items-center gap-3 rounded-xl p-2.5 text-[var(--b-text-primary)] no-underline hover:bg-[var(--b-bg-raised)] hover:no-underline data-[highlighted=true]:bg-[var(--b-bg-raised)] data-[highlighted=true]:outline-2 data-[highlighted=true]:-outline-offset-2 data-[highlighted=true]:outline-[var(--b-text-primary)] data-[highlighted=true]:outline-solid"
    >
      {thumbnails && modImage(mod) ? (
        <span className="block w-[32%] max-w-40 shrink-0 rounded-lg">
          <ModPreview mod={mod}>
            <img
              loading="lazy"
              decoding="async"
              width={160}
              height={100}
              className="w-full rounded-lg object-contain"
              src={modImage(mod)}
              alt=""
            />
          </ModPreview>
        </span>
      ) : (
        <img
          loading="lazy"
          decoding="async"
          width={44}
          height={44}
          className="size-11 shrink-0 rounded-xl"
          src={modIcon(mod)}
          alt=""
        />
      )}
      <span className={"min-w-0 flex-1" + (summaries ? "" : " line-clamp-3")}>
        <span className="block text-[15px] font-semibold">
          {copy.name(mod.id)}
        </span>
        <span className="block text-sm text-[var(--b-text-secondary)] [&:lang(ja)]:[word-break:auto-phrase]">
          {showApp && (
            <>
              <span className="font-medium text-[var(--b-text-primary)]">
                <span className="me-1.5 inline-flex align-[-0.2em]">
                  <AppBadge app={mod.app} size={16} />
                </span>
                {appName(mod.app)}
              </span>
              {" · "}
            </>
          )}
          {summaries?.[mod.id] ?? copy.summary(mod.id)}
        </span>
      </span>
      <IconArrowRight
        size={16}
        aria-hidden
        className="shrink-0 rtl:rotate-180"
      />
    </ModPreviewLink>
  ));
  return scroll ? (
    <Rail compact>{rows}</Rail>
  ) : (
    <div className={rowGrid}>{rows}</div>
  );
}

function ModAppFilter({
  appId,
  onSelect,
}: {
  appId: ModAppId | "all";
  onSelect: (id: string) => void;
}) {
  const t = useT();
  const allApps = t("store.all");
  const search = t("store.search");
  const appName = useAppName();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const label = appId === "all" ? allApps : appName(appId);
  const options = [
    { id: "all", name: allApps },
    ...modAppIds.map((id) => ({ id, name: appName(id) })),
  ];
  function changeOpen(value: boolean) {
    setOpen(value);
    if (!value) setQuery("");
  }
  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <PopoverTrigger
        aria-label={label + " · " + search}
        className="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-full border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-3.5 py-1.5 text-sm font-medium text-[var(--b-text-primary)] max-sm:min-h-11"
      >
        <span className="truncate">{label}</span>
        <IconChevronDown
          size={16}
          aria-hidden
          className="shrink-0 text-[var(--b-text-secondary)]"
        />
      </PopoverTrigger>
      <PopoverContent
        aria-label={search}
        align="end"
        collisionPadding={12}
        className="builder-brand-tokens w-64 max-w-[calc(100vw-24px)] border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-0"
      >
        <Command
          label={search}
          loop
          defaultValue={appId}
          className="bg-[var(--b-bg-page)] text-[var(--b-text-primary)]"
          filter={(value, search, keywords) =>
            matchesSearch(search, [value, ...(keywords ?? [])]) ? 1 : 0
          }
        >
          <CommandInput
            autoFocus
            placeholder={search}
            value={query}
            onValueChange={setQuery}
            className="min-w-0 border-0 max-sm:text-base"
          />
          <CommandList className="max-h-[min(16rem,40dvh,calc(var(--radix-popover-content-available-height)-3rem))] overscroll-contain p-1">
            <CommandEmpty className="break-words p-3 text-sm">
              {t("search.noResults", { query })}
            </CommandEmpty>
            {options.map(({ id, name }) => (
              <CommandItem
                key={id}
                value={id}
                keywords={[name]}
                onSelect={() => {
                  changeOpen(false);
                  onSelect(id);
                }}
                className="flex min-h-9 cursor-pointer items-center justify-between gap-2 px-3 text-sm data-[selected=true]:bg-[color-mix(in_srgb,currentColor_10%,transparent)] data-[selected=true]:text-[var(--b-text-primary)] max-sm:min-h-11"
              >
                {name}
                {appId === id && <IconCheck aria-hidden size={16} />}
              </CommandItem>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}

function ModShelves({
  previous,
  category,
  action,
}: {
  previous?: readonly TileTheme[] | undefined;
  category?: AppGroupId | undefined;
  action: (id: AppGroupId) => ReactNode;
}) {
  const t = useT();
  return useModShelves(previous, category).map(({ id, tiles, rows }) => (
    <Shelf
      key={id}
      title={t(`store.${id}`)}
      headingId={"category-" + id}
      action={action(id)}
    >
      {tiles.length > 0 && <ModTileGrid tiles={tiles} />}
      {rows.length > 0 && <ModRows list={rows} showApp scroll={!category} />}
    </Shelf>
  ));
}

function ModResults({
  previous,
  term,
  list,
}: {
  previous?: readonly TileTheme[] | undefined;
  term: string;
  list: readonly Mod[];
}) {
  const copy = useModCopy();
  const appName = useAppName();
  const { picks, rows } = useModShelf(list, term ? [] : featuredMods);
  const exact = new Set(
    term
      ? rows.filter((mod) => isModNameMatch(term, mod, copy.name(mod.id)))
      : [],
  );
  const hosts = new Set([...Array.from(exact, (mod) => mod.app), ...modAppIds]);
  return (
    <>
      {picks.length > 0 && <ModPromoGrid list={picks} previous={previous} />}
      {Array.from(hosts).map((id) => {
        const items = rows.filter((mod) => mod.app === id);
        return items.length ? (
          <section key={id} className="mt-3 flex flex-col gap-2">
            <h3 className="m-0 text-xl font-medium">{appName(id)}</h3>
            <ModRows
              list={items.sort(
                (a, b) => Number(exact.has(b)) - Number(exact.has(a)),
              )}
            />
          </section>
        ) : null;
      })}
    </>
  );
}

export function ModsBrowser({
  previous,
  term,
  selected,
  appId,
  category,
  action,
  filters,
}: {
  previous?: readonly TileTheme[] | undefined;
  term: string;
  selected: Mod | undefined;
  appId: ModAppId | "all";
  category?: AppGroupId | undefined;
  action: (id: AppGroupId) => ReactNode;
  filters?: ReactNode;
}) {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const appName = useAppName();
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const settled = useShellSettled();
  const art = selected && modArtwork(selected);
  const preview = selected && modPoster(selected);
  const video = selected && modVideo(selected);
  const frame = art?.listing?.wide ?? (selected && modDetail(selected)) ?? art;
  function setAppId(id: string) {
    const next = new URLSearchParams(params);
    next.delete("mod");
    next.delete("category");
    if (selected) next.delete("q");
    if (id === "all") next.delete("app");
    else next.set("app", id);
    setParams(next, { preventScrollReset: true });
  }
  const matches = useModSearch(term);
  const list = (appId === "all" ? mods : modsForApp(appId)).filter(matches);
  const browsing = appId === "all" && !term && !selected;
  useEffect(() => {
    if (!hash.startsWith("#mod-")) return;
    const id = hash.slice(1);
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    return highlightMod(id);
  }, [hash, settled]);
  return (
    <section className={"flex flex-col " + (browsing ? "gap-10" : "gap-4")}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
          {t("store.modsShelf")}
        </h2>
        <ModAppFilter appId={appId} onSelect={setAppId} />
        {filters && <div className="w-full min-w-0">{filters}</div>}
      </div>
      {selected && (
        <article className="grid gap-6 rounded-2xl border border-solid border-[var(--b-border-default)] p-5 md:grid-cols-2">
          {video && preview ? (
            <div className="min-w-0 self-center rounded-xl">
              <StoreVideo
                clip={video}
                poster={preview}
                alt={copy.name(selected.id)}
              />
              <ClipCredit src={video.src} className="mt-2" />
            </div>
          ) : art && frame ? (
            <a
              href={frame.screenshot}
              className="grid min-w-0 cursor-zoom-in content-center gap-3 rounded-xl"
            >
              {!art.listing && <ModCloseUp detail={art} />}
              <picture>
                {art.listing && (
                  <source
                    media="(width < 48rem)"
                    srcSet={art.listing.narrow.screenshot}
                    width={art.listing.narrow.width}
                    height={art.listing.narrow.height}
                  />
                )}
                <img
                  src={frame.screenshot}
                  width={frame.width}
                  height={frame.height}
                  loading="lazy"
                  decoding="async"
                  alt={copy.name(selected.id)}
                  className="block h-auto w-full rounded-xl"
                />
              </picture>
            </a>
          ) : (
            <div
              className={`relative aspect-[16/10] overflow-hidden rounded-xl bg-linear-to-br ${tint(2)}`}
            >
              {preview ? (
                <a href={preview} className="absolute inset-0 cursor-zoom-in">
                  <img
                    src={preview}
                    width={"width" in selected ? selected.width : undefined}
                    height={"height" in selected ? selected.height : undefined}
                    alt={copy.name(selected.id)}
                    loading="lazy"
                    decoding="async"
                    className="size-full object-contain"
                  />
                </a>
              ) : (
                <div className="absolute inset-0 grid place-items-center">
                  <img
                    loading="lazy"
                    decoding="async"
                    width={96}
                    height={96}
                    className="rounded-2xl"
                    src={modIcon(selected)}
                    alt=""
                  />
                </div>
              )}
            </div>
          )}
          <div className="flex flex-col items-start justify-center gap-4">
            {apps.some((app) => app.id === selected.app) ? (
              <Link
                className="flex items-center gap-3 hover:underline"
                to={path("/apps/store/" + selected.app + "/")}
              >
                <AppBadge app={selected.app} size={36} />
                {appName(selected.app)}
              </Link>
            ) : (
              <span className="flex items-center gap-3">
                <AppBadge app={selected.app} size={36} />
                {appName(selected.app)}
              </span>
            )}
            <h3 className="m-0 text-2xl font-semibold">
              {copy.name(selected.id)}
            </h3>
            <p className="m-0 text-[var(--b-text-secondary)]">
              {copy.summary(selected.id)}
            </p>
            <button
              type="button"
              className="cursor-pointer bg-transparent text-sm text-[var(--b-text-primary)]"
              onClick={() => setAppId("all")}
            >
              {t("store.seeAllMods")}
            </button>
          </div>
        </article>
      )}
      {!selected && !list.length && (
        <p role="status">{t("store.results")} · 0</p>
      )}
      {selected ? (
        <ModHost mod={selected} />
      ) : browsing ? (
        <ModShelves previous={previous} category={category} action={action} />
      ) : (
        <ModResults previous={previous} term={term} list={list} />
      )}
      {!selected && list.length > 0 && <MakeModAction appId={appId} />}
    </section>
  );
}

export function ModHost({ mod }: { mod: Mod }) {
  const t = useT();
  const path = useStorePath();
  const host = apps.find((item) => item.id === mod.app);
  if (!host) return <StoreMods appId={mod.app} current={mod} />;
  const product = listingCopy(host.id)?.alternative;
  const summary = listingText(host.id, t).summary;
  return (
    <div className="mt-4 flex min-w-0 flex-col gap-10 border-t border-solid border-[var(--b-border-subtle)] pt-8">
      <section className="flex min-w-0 items-start gap-4">
        <Link
          to={path("/apps/store/" + host.id)}
          aria-label={host.name}
          className="shrink-0"
        >
          <AppBadge app={mod.app} size={56} />
        </Link>
        <div className="flex min-w-0 flex-col gap-2">
          <h2 className="m-0 text-2xl font-medium leading-tight tracking-[-0.025em]">
            <Link
              to={path("/apps/store/" + host.id)}
              className="inline-flex items-center gap-2 text-[var(--b-text-primary)] no-underline hover:underline"
            >
              {t("store.modDetail.about", { app: host.name })}
              <IconArrowRight
                size={18}
                aria-hidden
                className="shrink-0 rtl:rotate-180"
              />
            </Link>
          </h2>
          <p className="m-0 max-w-prose text-base leading-relaxed">
            {summary}{" "}
            {isReleased(host.id) &&
              (product && !notPlainlyOpenSource.has(host.id)
                ? t("store.modDetail.alternativeInfo", {
                    app: host.name,
                    product,
                  })
                : t("store.modDetail.appInfo", { app: host.name }))}
          </p>
        </div>
      </section>
      <StoreMods appId={host.id} current={mod} />
    </div>
  );
}

// Lead with visually distinct tools on hosts that have many illustrated mods.
const detailPicks = new Set([
  "excalidraw-tidy-diagram",
  "excalidraw-paste-table",
  "excalidraw-export-grid",
  "excalidraw-code-window",
  "openpencil-remap-fonts",
  "openpencil-spacing-guides",
  "openpencil-preview-breakpoints",
  "openpencil-simulate-colorblindness",
  "figcraft-explode-layers",
  "figcraft-merge-shades",
  "figcraft-classic-tools",
  "figcraft-check-tap-zones",
  "figcraft-stress-test-text",
  "photocraft-history-wipe",
  "photocraft-darkroom",
  "photocraft-separate-texture",
  "photocraft-check-fringes",
]);

// i18n-ignore: English reviews only.
const reviewMods = {
  title: "Mods",
  view: "View mod",
  all: "See all mods",
  lead: "Mods change how an app looks or works.",
  get: " Get one below, or ",
  make: "make your own",
  describe: " by describing the change you want. ",
  what: "What are mods?",
  action: "Get mod",
  linux: "Linux only",
};

const modAction = (mod: Mod) =>
  isReleasedMod(mod) ? reviewMods.action : reviewMods.view;

/** An app's mods in its review: a picture, what it does and a way to get it. */
export function ReviewMods({ appId }: { appId: string }) {
  const path = useStorePath();
  const copy = useModCopy();
  const list = modsForApp(appId);
  if (!list.length) return null;
  const link = "underline! underline-offset-4";
  return (
    <section
      id="mods"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-8"
    >
      <div className="flex items-center justify-between gap-5">
        <h2 className="m-0 text-2xl font-medium tracking-tight">
          {reviewMods.title}
        </h2>
        <Link
          to={path(modsHub.path, "?app=" + appId)}
          className="inline-flex items-center gap-1.5 text-[15px] whitespace-nowrap text-[var(--b-text-primary)] no-underline hover:underline"
        >
          {reviewMods.all}
          <IconArrowRight size={15} aria-hidden />
        </Link>
      </div>
      <p className="mt-4 mb-0 max-w-[72ch] leading-relaxed text-[var(--b-text-secondary)]">
        <span className="text-[var(--b-text-primary)]">{reviewMods.lead}</span>
        {isReleased(appId) ? (
          <>
            {reviewMods.get}
            <Link className={link} to="/docs/mods/#make-your-own-mod">
              {reviewMods.make}
            </Link>
            {reviewMods.describe}
          </>
        ) : (
          " "
        )}
        <Link className={link} to={path(modsHub.path)}>
          {reviewMods.what}
        </Link>
      </p>
      <div className="mt-8 grid gap-x-11 gap-y-8 lg:grid-cols-2">
        {list.map((mod) => (
          <div
            key={mod.id}
            id={"mod-" + mod.id}
            className="grid min-w-0 scroll-mt-32 items-center gap-4 sm:grid-cols-2 sm:gap-6"
          >
            <div className="relative rounded-[10px]">
              <ModPreview mod={mod}>
                <img
                  loading="lazy"
                  decoding="async"
                  width={570}
                  height={400}
                  src={modImage(mod) ?? modIcon(mod)}
                  alt=""
                  className={`aspect-[285/200] w-full rounded-[10px] border border-solid border-[var(--b-border-default)] ${modImage(mod) ? "object-cover object-left-top" : "object-contain p-[15%]"}`}
                />
              </ModPreview>
              <CornerBadge>
                <AppBadge app={mod.app} size={36} />
              </CornerBadge>
            </div>
            <div className="min-w-0">
              <h3 className="m-0 text-[17px] font-medium">
                {copy.name(mod.id)}
              </h3>
              <p className="mt-2 mb-3.5 text-[15px] leading-normal text-[var(--b-text-secondary)]">
                {copy.summary(mod.id)}
              </p>
              <Link
                to={modHref(path, mod)}
                aria-label={modAction(mod) + " · " + copy.name(mod.id)}
                className="inline-flex rounded-md bg-[var(--b-text-primary)] px-3.5 py-2 text-sm font-medium whitespace-nowrap text-[var(--b-bg-page)] no-underline hover:no-underline"
              >
                {modAction(mod)}
              </Link>
              {isLinuxOnly(appId) && (
                <span className="ms-3 text-sm text-[var(--b-text-secondary)]">
                  {reviewMods.linux}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

export function StoreMods({
  appId,
  current,
}: {
  appId: string;
  current?: Mod;
}) {
  const t = useT();
  const storePath = useStorePath();
  const list = modsForApp(appId)
    .filter((mod) => mod.id !== current?.id)
    .sort((a, b) => Number(!!modDetail(b)) - Number(!!modDetail(a)));
  if (!list.length) return null;
  const candidates = list
    .filter(isPromoMod)
    .sort(
      (a, b) => Number(detailPicks.has(b.id)) - Number(detailPicks.has(a.id)),
    );
  const promos = candidates.slice(0, current ? 4 : 2);
  const compact = list.filter((mod) => !promos.includes(mod));
  return (
    <section id="mods" className="flex scroll-mt-36 flex-col gap-5">
      <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
        <Link
          data-an-prefetch="viewport"
          to={storePath(modsHub.path, "?app=" + appId)}
          className="inline-flex items-center gap-2.5 text-[var(--b-text-primary)] no-underline hover:no-underline"
        >
          {current
            ? t("store.modDetail.more", {
                app: hostApp(appId)?.name ?? appId,
              })
            : t("guides.mods")}{" "}
          <IconArrowRight size={18} aria-hidden className="rtl:rotate-180" />
        </Link>
      </h2>
      {!current && (
        <p className="m-0 -mt-2 text-base leading-relaxed text-[var(--b-text-secondary)]">
          {t("store.modsIntro")}
        </p>
      )}
      {promos.length > 0 && <ModPromoGrid list={promos} />}
      {compact.length > 0 && <ModRows list={compact} thumbnails />}
      {!(current && installCommand(current)) && <MakeModAction appId={appId} />}
    </section>
  );
}
