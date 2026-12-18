import { useT } from "@agent-native/core/client/i18n";
import { IconArrowRight, IconChevronDown } from "@tabler/icons-react";
import { Link, useSearchParams } from "react-router";

import { apps, canPromote } from "./store-content";
import { ModCloseUp } from "./store-mod-detail";
import { modArtwork, modDetail } from "./store-mod-details";
import { useModCopy } from "./store-mods-copy";
import {
  type Mod,
  type ModAppId,
  modAppIds,
  featuredMods,
  showcasePairs,
  modImage,
  modIcon,
  mods,
  modsForApp,
} from "./store-mods-data";
import { modHref, modsHub } from "./store-pages";
import { themedTiles, tint, type TileTheme } from "./store-palettes";
import { Rail } from "./store-rail";
import { useModSearch } from "./store-search";
import { useModShelf } from "./store-shelf";
import { useStorePath } from "./store-site-flag";
import { AppIcon, FeatureCard, promoGrid, rowGrid } from "./store-tiles";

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
  const storeApp = apps.find((entry) => entry.id === app);
  return storeApp ? <AppIcon app={storeApp} size={size} /> : null;
}

function ModTile({ mod, theme }: { mod: Mod; theme: TileTheme }) {
  const path = useStorePath();
  const copy = useModCopy();
  const t = useT();
  const image = modImage(mod);
  const detail = modArtwork(mod);
  return image ? (
    <FeatureCard
      to={modHref(path, mod)}
      theme={theme}
      name={copy.name(mod.id)}
      summary={copy.summary(mod.id)}
      action={t("store.viewMod")}
      image={image}
      {...("width" in mod ? { dimensions: mod } : {})}
      closeUp={detail && <ModCloseUp detail={detail} />}
      badge={<AppBadge app={mod.app} size={36} />}
    />
  ) : null;
}

const candidates = featuredMods.filter(
  (mod) => canPromote(mod.app) && modImage(mod),
);

export function DiscoverMods({ previous }: { previous: readonly TileTheme[] }) {
  const { picks, rows } = useModShelf(mods, candidates, true);
  return (
    <>
      {picks.length > 0 && <ModPromoGrid list={picks} previous={previous} />}
      {rows.length > 0 && <ModRows list={rows} scroll />}
    </>
  );
}

// Mods that ship a visual promo tile: curated picks, mods with rich artwork,
// and packaged mods with a real capture. Everything else stays a compact row.
const extraPromos: ReadonlySet<string> = new Set(["dbeaver-copy-mermaid"]);
export function isPromoMod(mod: Mod) {
  if (!canPromote(mod.app) || !modImage(mod)) return false;
  return (
    featuredMods.includes(mod) ||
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

export function ModRows({
  list,
  summaries,
  anchors,
  scroll,
}: {
  list: readonly Mod[];
  summaries?: Record<string, string>;
  anchors?: boolean;
  scroll?: boolean;
}) {
  const path = useStorePath();
  const copy = useModCopy();
  const rows = list.map((mod) => (
    <Link
      data-an-prefetch="viewport"
      key={mod.id}
      id={anchors ? "mod-" + mod.id : undefined}
      to={modHref(path, mod)}
      className="flex min-w-0 scroll-mt-36 items-center gap-3 rounded-xl p-2.5 text-[var(--b-text-primary)] no-underline hover:bg-[var(--b-bg-raised)] hover:no-underline data-[highlighted=true]:bg-[var(--b-bg-raised)] data-[highlighted=true]:outline-2 data-[highlighted=true]:outline-[var(--b-text-primary)] data-[highlighted=true]:outline-solid"
    >
      <img
        loading="lazy"
        decoding="async"
        width={44}
        height={44}
        className="size-11 shrink-0 rounded-xl"
        src={modIcon(mod)}
        alt=""
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold">
          {copy.name(mod.id)}
        </span>
        <span className="line-clamp-2 text-sm text-[var(--b-text-secondary)]">
          {summaries?.[mod.id] ?? copy.summary(mod.id)}
        </span>
      </span>
      <IconArrowRight size={16} aria-hidden className="shrink-0" />
    </Link>
  ));
  return scroll ? (
    <Rail compact>{rows}</Rail>
  ) : (
    <div className={rowGrid}>{rows}</div>
  );
}

const showcase: Mod[] = showcasePairs.flat().map((id) => {
  const mod = mods.find((item) => item.id === id);
  if (!mod || !canPromote(mod.app) || !modImage(mod))
    throw new Error("Missing Store showcase artwork for " + id);
  return mod;
});

// Store Mods tab: every real mod, filtered by app with the All apps dropdown.
export function ModsBrowser({
  previous,
  term,
  selected,
  appId,
}: {
  previous?: readonly TileTheme[] | undefined;
  term: string;
  selected: Mod | undefined;
  appId: ModAppId | "all";
}) {
  const t = useT();
  const copy = useModCopy();
  const appName = useAppName();
  const [params, setParams] = useSearchParams();
  const art = selected && modArtwork(selected);
  const preview = selected && modImage(selected);
  const frame = art?.listing?.wide ?? (selected && modDetail(selected)) ?? art;
  function setAppId(id: string) {
    const next = new URLSearchParams(params);
    next.delete("mod");
    if (selected) next.delete("q");
    if (id === "all") next.delete("app");
    else next.set("app", id);
    setParams(next, { preventScrollReset: true });
  }
  const matches = useModSearch(term);
  const list = (appId === "all" ? mods : modsForApp(appId)).filter(matches);
  const isDefault = appId === "all" && !term && !selected;
  const { picks, rows } = useModShelf(
    list,
    isDefault || term || selected ? [] : candidates,
  );
  const tiles = themedTiles(isDefault ? showcase : picks, previous);
  const sections = modAppIds.flatMap((id) => {
    const items = rows.filter(
      (mod) => mod.app === id && !(isDefault && showcase.includes(mod)),
    );
    return items.length
      ? [
          <section key={id} className="mt-3 flex flex-col gap-2">
            <h3 className="m-0 text-xl font-medium">{appName(id)}</h3>
            <ModRows list={items} />
          </section>,
        ]
      : [];
  });

  // Insert from the end so the offsets count only app sections.
  const sectionCount = sections.length;
  const pairs = Math.ceil(tiles.length / 2);
  for (let i = pairs - 1; i >= 0; i--) {
    sections.splice(
      Math.floor((i * sectionCount) / pairs),
      0,
      <ModTileGrid key={"pair-" + i} tiles={tiles.slice(i * 2, i * 2 + 2)} />,
    );
  }
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
          {t("store.modsShelf")}
        </h2>
        <span className="relative inline-flex min-w-0 max-w-full">
          <select
            aria-label={copy.filterByApp}
            value={appId}
            onChange={(event) => setAppId(event.target.value)}
            className="max-w-full cursor-pointer appearance-none rounded-full border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] py-1.5 pr-9 pl-3.5 text-sm font-medium text-[var(--b-text-primary)]"
          >
            <option value="all">{copy.allApps}</option>
            {modAppIds.map((id) => (
              <option key={id} value={id}>
                {appName(id)}
              </option>
            ))}
          </select>
          <IconChevronDown
            size={16}
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[var(--b-text-secondary)]"
          />
        </span>
      </div>
      {selected && (
        <article className="grid gap-6 rounded-2xl border border-solid border-[var(--b-border-default)] p-5 md:grid-cols-2">
          {art && frame ? (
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
            <div className="flex items-center gap-3">
              <AppBadge app={selected.app} size={36} />
              {appName(selected.app)}
            </div>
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
      {sections}
    </section>
  );
}

// Detail page: only the mods that belong to this app, promo tiles first.
export function StoreMods({ appId }: { appId: string }) {
  const t = useT();
  const storePath = useStorePath();
  const list = modsForApp(appId);
  if (!list.length) return null;
  const promos = list.filter(isPromoMod);
  const compact = list.filter((mod) => !isPromoMod(mod));
  return (
    <section id="mods" className="flex scroll-mt-36 flex-col gap-5">
      <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
        <Link
          data-an-prefetch="viewport"
          to={storePath(modsHub.path, "?app=" + appId)}
          className="inline-flex items-center gap-2.5 text-[var(--b-text-primary)] no-underline hover:no-underline"
        >
          {t("guides.mods")} <IconArrowRight size={18} aria-hidden />
        </Link>
      </h2>
      {promos.length > 0 && <ModPromoGrid list={promos} />}
      {compact.length > 0 && <ModRows list={compact} anchors />}
    </section>
  );
}
