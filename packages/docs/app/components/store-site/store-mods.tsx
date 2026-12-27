import { useOptionalLocale, useT } from "@agent-native/core/client/i18n";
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
  appGroups,
  apps,
  isLinuxOnly,
  isReleased,
  supportsLargeCards,
  withdrawnMods,
} from "./store-content";
import { Highlights, stripHighlights } from "./store-highlights";
import { listingCopy, listingText } from "./store-listing-copy";
import { modDetail } from "./store-mod-details";
import { hostApp, needsTerminal } from "./store-mod-hosts";
import { listingModIntro, modIntro } from "./store-mod-ideas";
import { largeModCount, modsInOrder, rankPromos } from "./store-mod-order";
import { useModCopy } from "./store-mods-copy";
import {
  type Mod,
  type ModAppId,
  modAppIds,
  everydayMods,
  illustratedMods,
  modImage,
  modCardPoster,
  modCardVideo,
  modIcon,
  modsForApp,
  modsInGroup,
  offersMods,
  publicMods,
} from "./store-mods-data";
import { MakeModAction } from "./store-open";
import { modHref, modsHub } from "./store-pages";
import { isModNameMatch, matchesSearch, useModSearch } from "./store-search";
import { highlightMod } from "./store-section-nav";
import { useStorePath } from "./store-site-flag";
import {
  AppIcon,
  FeatureCard,
  promoGrid,
  rowGrid,
  Shelf,
  StoreRow,
} from "./store-tiles";

type ModSummaries = Partial<Record<string, string>>;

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

/** A mod’s icon with its app’s in the corner, which sets it apart from an app. */
export function ModIcon({
  mod,
  size = 52,
  showHost = true,
}: {
  mod: Mod;
  size?: number;
  showHost?: boolean;
}) {
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <img
        loading="lazy"
        decoding="async"
        width={size}
        height={size}
        className="block size-full rounded-[22%]"
        src={modIcon(mod)}
        alt=""
      />
      {showHost && (
        <span
          data-host-badge=""
          className="absolute -end-1 -bottom-1 rounded-[26%] bg-[var(--b-bg-page)] p-0.5"
        >
          <AppBadge app={mod.app} size={Math.round(size * 0.42)} />
        </span>
      )}
    </span>
  );
}

function ModTile({ mod, summary }: { mod: Mod; summary?: string | undefined }) {
  const path = useStorePath();
  const copy = useModCopy();
  const t = useT();
  const image = modCardPoster(mod);
  const text = stripHighlights(summary ?? copy.summary(mod.id));
  return (
    <FeatureCard
      to={modHref(path, mod)}
      name={copy.name(mod.id)}
      summary={
        withdrawnMods.has(mod.id)
          ? `${text} · ${t("store.modDetail.unavailable", {
              name: copy.name(mod.id),
            })}`
          : isLinuxOnly(mod.app)
            ? `${text} · ${t("store.linuxOnly")}`
            : text
      }
      action={t("store.viewDetails")}
      icon={<ModIcon mod={mod} />}
      image={image}
      video={modCardVideo(mod)}
      {...("width" in mod ? { dimensions: mod } : {})}
    />
  );
}

/** A short row of everyday mods for the Apps page. */
export function DiscoverMods() {
  const ranked = rankPromos(everydayMods.filter(isPromoMod));
  const lead = ranked.at(0);
  const partner = ranked.find((mod) => mod.app !== lead?.app);
  const picks = [lead, partner].filter((mod) => mod !== undefined);
  const rows = everydayMods.filter((mod) => !picks.includes(mod)).slice(0, 6);
  return (
    <>
      <ModPromoGrid list={picks} />
      <ModRows list={rows} showApp />
    </>
  );
}

// Mods that ship a visual promo tile: curated picks, mods with rich artwork,
// and packaged mods with a real capture. Everything else stays a compact row.
const extraPromos: ReadonlySet<string> = new Set([
  "dbeaver-copy-mermaid",
  "opencode-review",
  "super-productivity-focus3",
]);
export function isPromoMod(mod: Mod) {
  if (!supportsLargeCards(mod.app) || !modImage(mod)) return false;
  return (
    illustratedMods.includes(mod) ||
    extraPromos.has(mod.id) ||
    "openApp" in mod ||
    !!modDetail(mod)
  );
}

const hasManyMods = (appId: string) => modsForApp(appId).length >= 4;

/** The large cards for an app's mods. One alone would leave half the row empty. */
function leadMods(list: readonly Mod[], limit: number) {
  const first = list.at(0);
  const large = !!first && hasManyMods(first.app);
  const picks = rankPromos(
    list.filter(large ? (mod) => modImage(mod) : isPromoMod),
  ).slice(0, limit);
  return picks.slice(0, picks.length - (picks.length % 2));
}

export function ModPromoGrid({
  list,
  summaries,
}: {
  list: readonly Mod[];
  summaries?: ModSummaries | undefined;
}) {
  return (
    <div data-mods="large" className={promoGrid}>
      {list.map((mod) => (
        <div
          key={mod.id}
          id={"mod-" + mod.id}
          className="scroll-mt-36 rounded-2xl outline-offset-4 data-[highlighted=true]:outline-2 data-[highlighted=true]:outline-[var(--b-text-primary)] data-[highlighted=true]:outline-solid"
        >
          <ModTile mod={mod} summary={summaries?.[mod.id]} />
        </div>
      ))}
    </div>
  );
}

export function ModRows({
  list,
  summaries,
  showApp,
  stack,
}: {
  list: readonly Mod[];
  summaries?: ModSummaries | undefined;
  showApp?: boolean;
  stack?: boolean;
}) {
  const path = useStorePath();
  const copy = useModCopy();
  const appName = useAppName();
  const t = useT();
  if (!list.length) return null;
  return (
    <div data-mods="rows" className={stack ? "grid gap-y-1" : rowGrid}>
      {list.map((mod) => (
        <StoreRow
          key={mod.id}
          id={"mod-" + mod.id}
          to={modHref(path, mod)}
          icon={<ModIcon mod={mod} />}
          name={copy.name(mod.id)}
          summary={
            <>
              {showApp && (
                <>
                  <span className="font-medium text-[var(--b-text-primary)]">
                    {appName(mod.app)}
                  </span>
                  {" · "}
                </>
              )}
              {stripHighlights(summaries?.[mod.id] ?? copy.summary(mod.id))}
              {withdrawnMods.has(mod.id)
                ? " · " +
                  t("store.modDetail.unavailable", {
                    name: copy.name(mod.id),
                  })
                : ""}
            </>
          }
          action={t("store.viewDetails")}
        />
      ))}
    </div>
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

function AppMods({ appId, list }: { appId: ModAppId; list: readonly Mod[] }) {
  const path = useStorePath();
  const appName = useAppName();
  const promos = hasManyMods(appId) ? leadMods(list, 2) : [];
  const rows = list.filter((mod) => !promos.includes(mod));
  const listed = apps.some((app) => app.id === appId);
  const heading = (
    <>
      <AppBadge app={appId} size={24} />
      {appName(appId)}
    </>
  );
  const headingStyle = "inline-flex items-center gap-2.5";
  return (
    <section className="flex min-w-0 flex-col gap-3">
      <h3 className="m-0 text-xl font-medium">
        {listed ? (
          <Link
            to={path("/apps/store/" + appId)}
            className={`${headingStyle} text-[var(--b-text-primary)] no-underline hover:underline`}
          >
            {heading}
          </Link>
        ) : (
          <span className={headingStyle}>{heading}</span>
        )}
      </h3>
      {promos.length > 0 && <ModPromoGrid list={promos} />}
      {rows.length > 0 && <ModRows list={rows} stack={!hasManyMods(appId)} />}
    </section>
  );
}

/** Every mod once: categories, then apps, with the largest groups first. */
function ModCatalog({ list }: { list: readonly Mod[] }) {
  const t = useT();
  return appGroups.map(({ id }) => {
    const group = modsInGroup(id).filter((mod) => list.includes(mod));
    if (!group.length) return null;
    const hosts = modAppIds
      .map((appId) => ({
        appId,
        items: group.filter((mod) => mod.app === appId),
      }))
      .filter(({ items }) => items.length)
      .sort((a, b) => b.items.length - a.items.length);
    return (
      <Shelf key={id} title={t(`store.${id}`)} headingId={"category-" + id}>
        {/* Apps with a few mods sit side by side under the ones with cards. */}
        <div className="grid gap-x-4 gap-y-8 md:grid-cols-2 xl:grid-cols-3">
          {hosts.map(({ appId, items }) => (
            <div
              key={appId}
              className={hasManyMods(appId) ? "col-span-full" : "min-w-0"}
            >
              <AppMods appId={appId} list={items} />
            </div>
          ))}
        </div>
      </Shelf>
    );
  });
}

export function ModsBrowser({
  term,
  appId,
  category,
  filters,
}: {
  term: string;
  appId: ModAppId | "all";
  category?: AppGroupId | undefined;
  filters?: ReactNode;
}) {
  const t = useT();
  const copy = useModCopy();
  const [params, setParams] = useSearchParams();
  const { hash } = useLocation();
  const settled = useShellSettled();
  function setAppId(id: string) {
    const next = new URLSearchParams(params);
    next.delete("mod");
    next.delete("category");
    if (id === "all") next.delete("app");
    else next.set("app", id);
    setParams(next, { preventScrollReset: true });
  }
  const matches = useModSearch(term);
  const list = (category ? modsInGroup(category) : publicMods).filter(
    (mod) => (appId === "all" || mod.app === appId) && matches(mod),
  );
  const exact = (mod: Mod) => isModNameMatch(term, mod, copy.name(mod.id));
  useEffect(() => {
    if (!hash.startsWith("#mod-")) return;
    const id = hash.slice(1);
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
    return highlightMod(id);
  }, [hash, settled]);
  return (
    <section className={"flex flex-col " + (term ? "gap-4" : "gap-10")}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
          {t("store.modsShelf")}
        </h2>
        <ModAppFilter appId={appId} onSelect={setAppId} />
        {filters && <div className="w-full min-w-0">{filters}</div>}
      </div>
      {!list.length ? (
        <p role="status">{t("store.results")} · 0</p>
      ) : term ? (
        <ModRows
          list={list.sort((a, b) => Number(exact(b)) - Number(exact(a)))}
          showApp
        />
      ) : (
        <ModCatalog list={list} />
      )}
      {list.length > 0 && <MakeModAction appId={appId} />}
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
          <p className="m-0 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
            <Highlights text={summary} />{" "}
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

// i18n-ignore: English reviews only.
const reviewMods = {
  title: "Mods",
  all: "See all mods",
  what: "What are mods?",
};

/** An app’s leading mods on large cards and the others in compact rows. */
export function ModCards({
  large,
  small = [],
  summaries,
}: {
  large: readonly Mod[];
  small?: readonly Mod[];
  summaries?: ModSummaries | undefined;
}) {
  return (
    <div className="flex flex-col gap-4">
      {large.length > 0 && <ModPromoGrid list={large} summaries={summaries} />}
      <ModRows list={small} summaries={summaries} />
    </div>
  );
}

/**
 * One app's mods, on every page that lists them: the four strongest large, the
 * others compact. `few` is a page's own layout for an app with four or fewer.
 */
export function AppModList({
  list,
  summaries,
  few,
}: {
  list: readonly Mod[];
  summaries?: ModSummaries | undefined;
  few?: ReactNode;
}) {
  if (list.length <= largeModCount)
    return few ?? <ModCards large={list} summaries={summaries} />;
  const ranked = modsInOrder(list);
  return (
    <ModCards
      large={ranked.slice(0, largeModCount)}
      small={ranked.slice(largeModCount)}
      summaries={summaries}
    />
  );
}

/** An app's mods in its review. */
export function ReviewMods({ appId, name }: { appId: string; name: string }) {
  const path = useStorePath();
  const list = modsForApp(appId);
  if (!list.length) return null;
  const link = "underline! underline-offset-4";
  return (
    <section
      id="mods"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-10 md:pt-12"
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
      <p className="mt-4 mb-0 max-w-[68ch] leading-relaxed text-[var(--b-text-secondary)]">
        <Highlights text={modIntro(appId, name)} />{" "}
        <Link className={link} to={path(modsHub.path)}>
          {reviewMods.what}
        </Link>
      </p>
      <div className="mt-6">
        <AppModList list={list} />
      </div>
      {offersMods(appId) && (
        <div className="mt-6">
          <MakeModAction appId={appId} />
        </div>
      )}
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
  const { locale } = useOptionalLocale() ?? { locale: "en-US" as const };
  const host = hostApp(appId);
  const storePath = useStorePath();
  const list = modsForApp(appId)
    .filter((mod) => mod.id !== current?.id)
    .sort((a, b) => Number(!!modDetail(b)) - Number(!!modDetail(a)));
  if (!list.length) return null;
  const promos = leadMods(list, current ? 4 : 2);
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
        <p className="m-0 -mt-2 max-w-[68ch] text-base leading-relaxed text-[var(--b-text-secondary)]">
          {locale === "en-US" && host ? (
            <Highlights
              text={listingModIntro(appId, host.name, t("store.getPaused"))}
            />
          ) : (
            t("store.modsIntro")
          )}
        </p>
      )}
      <AppModList
        list={list}
        few={<ModCards large={promos} small={compact} />}
      />
      {!(current && needsTerminal(current)) && <MakeModAction appId={appId} />}
    </section>
  );
}
