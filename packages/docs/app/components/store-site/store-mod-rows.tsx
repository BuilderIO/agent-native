import { useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";

import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import { communityModPath, type CommunityMod } from "./store-community-mods";
import {
  apps,
  isLinuxOnly,
  supportsLargeCards,
  withdrawnMods,
} from "./store-content";
import { stripHighlights } from "./store-highlights";
import { modDetail } from "./store-mod-details";
import { hostApp } from "./store-mod-hosts";
import { largeModCount, modsInOrder, rankPromos } from "./store-mod-order";
import { useModCopy } from "./store-mods-copy";
import {
  type Mod,
  type ModAppId,
  everydayMods,
  illustratedMods,
  modImage,
  modCardPoster,
  modCardVideo,
  modIcon,
  modsForApp,
} from "./store-mods-data";
import { modHref } from "./store-pages";
import { useStorePath } from "./store-site-flag";
import {
  AppIcon,
  FeatureCard,
  promoGrid,
  rowGrid,
  StoreRow,
} from "./store-tiles";

export type ModSummaries = Partial<Record<string, string>>;

const t3 = apps.find((app) => app.id === "t3");

export function useAppName() {
  const copy = useModCopy();
  return (id: ModAppId) =>
    id === "t3" ? (t3?.name ?? "T3 Code") : copy.appName(id);
}

export function AppBadge({ app, size }: { app: ModAppId; size: number }) {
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

/**
 * The one card/row view model for official and community mods. Official
 * listings adapt the static catalog; community listings adapt the checked
 * Labs feed. Cards and rows render only this shape.
 */
export interface ModListing {
  key: string;
  app: string;
  name: string;
  summary: string;
  suffix?: string | undefined;
  href: string;
  icon: ReactNode;
  image?: string | undefined;
  video?: StoreClip | undefined;
  dimensions?: { width: number; height: number } | undefined;
}

export function CommunityModIcon({
  mod,
  size = 52,
}: {
  mod: CommunityMod;
  size?: number;
}) {
  const badge = (
    <span
      data-host-badge=""
      className="absolute -end-1 -bottom-1 rounded-[26%] bg-[var(--b-bg-page)] p-0.5"
    >
      <AppBadge app={mod.app as ModAppId} size={Math.round(size * 0.42)} />
    </span>
  );
  if (mod.icon) {
    return (
      <span className="relative shrink-0" style={{ width: size, height: size }}>
        <img
          loading="lazy"
          decoding="async"
          width={size}
          height={size}
          className="block size-full rounded-[22%] object-cover"
          src={mod.icon}
          alt=""
        />
        {badge}
      </span>
    );
  }
  const initial = (mod.creator.trim().at(0) ?? "?").toUpperCase();
  return (
    <span className="relative shrink-0" style={{ width: size, height: size }}>
      <span
        aria-hidden="true"
        className="grid size-full place-items-center rounded-[22%] bg-[var(--b-bg-raised)] text-[var(--b-text-primary)] ring-1 ring-[var(--b-border-subtle)]"
        style={{ fontSize: Math.round(size * 0.42), fontWeight: 600 }}
      >
        {initial}
      </span>
      {badge}
    </span>
  );
}

type Translate = ReturnType<typeof useT>;
type StorePathFn = ReturnType<typeof useStorePath>;

export function communityModListing(
  mod: CommunityMod,
  t: Translate,
  path: StorePathFn,
): ModListing {
  const checks =
    mod.checks.aiScan === "passed"
      ? t("store.community.aiPassedShort", { defaultValue: "AI scan passed" })
      : t("store.community.aiNotRunShort", {
          defaultValue: "No Agent-Native AI scan",
        });
  return {
    key: mod.slug,
    app: mod.app,
    name: mod.name,
    summary: mod.summary,
    suffix:
      t("store.community.byCreator", {
        defaultValue: "By {{creator}}",
        creator: mod.creator,
      }) +
      " · " +
      t("store.community.community", { defaultValue: "Community" }) +
      " · " +
      checks,
    href: path(communityModPath(mod)),
    icon: <CommunityModIcon mod={mod} />,
    image: mod.screenshots[1] ?? mod.screenshots[0],
  };
}

function ListingCard({ listing }: { listing: ModListing }) {
  const t = useT();
  const text = stripHighlights(
    listing.suffix ? `${listing.summary} · ${listing.suffix}` : listing.summary,
  );
  return (
    <FeatureCard
      to={listing.href}
      name={listing.name}
      summary={text}
      action={t("store.viewDetails")}
      icon={listing.icon}
      image={listing.image}
      video={listing.video}
      {...(listing.dimensions ? { dimensions: listing.dimensions } : {})}
    />
  );
}

function ModTile({ mod, summary }: { mod: Mod; summary?: string | undefined }) {
  const path = useStorePath();
  const copy = useModCopy();
  const t = useT();
  const name = copy.name(mod.id);
  const listing: ModListing = {
    key: mod.id,
    app: mod.app,
    name,
    summary: summary ?? copy.summary(mod.id),
    suffix: withdrawnMods.has(mod.id)
      ? t("store.modDetail.unavailable", { name })
      : isLinuxOnly(mod.app)
        ? t("store.linuxOnly")
        : undefined,
    href: modHref(path, mod),
    icon: <ModIcon mod={mod} />,
    image: modCardPoster(mod),
    video: modCardVideo(mod),
    dimensions: "width" in mod ? mod : undefined,
  };
  return <ListingCard listing={listing} />;
}

export function DiscoverMods({
  community = [],
}: {
  /** Curated, checked community listings for Discover. */
  community?: readonly CommunityMod[];
}) {
  const t = useT();
  const path = useStorePath();
  const ranked = rankPromos(everydayMods.filter(isPromoMod));
  const lead = ranked.at(0);
  const partner = ranked.find((mod) => mod.app !== lead?.app);
  const picks = [lead, partner].filter((mod) => mod !== undefined);
  const rows = everydayMods.filter((mod) => !picks.includes(mod)).slice(0, 6);
  const featured = community
    .slice(0, 2)
    .map((mod) => communityModListing(mod, t, path));
  return (
    <>
      <ModPromoGrid list={picks} />
      <ModRows list={rows} showApp />
      {featured.length > 0 && <ModListingRows listings={featured} showApp />}
    </>
  );
}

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

export const hasManyMods = (appId: string) => modsForApp(appId).length >= 4;

export function leadMods(list: readonly Mod[], limit: number) {
  const first = list.at(0);
  const large = !!first && hasManyMods(first.app);
  const picks = rankPromos(
    list.filter(large ? (mod) => modImage(mod) : isPromoMod),
  ).slice(0, limit);
  return picks.slice(0, picks.length - (picks.length % 2));
}

export function ModListingPromoGrid({
  listings,
}: {
  listings: readonly ModListing[];
}) {
  return (
    <div data-mods="large" className={promoGrid}>
      {listings.map((listing) => (
        <div
          key={listing.key}
          id={"mod-" + listing.key}
          className="scroll-mt-36 rounded-2xl outline-offset-4 data-[highlighted=true]:outline-2 data-[highlighted=true]:outline-[var(--b-text-primary)] data-[highlighted=true]:outline-solid"
        >
          <ListingCard listing={listing} />
        </div>
      ))}
    </div>
  );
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

export function ModListingRows({
  listings,
  showApp,
  stack,
}: {
  listings: readonly ModListing[];
  showApp?: boolean;
  stack?: boolean;
}) {
  const appName = useAppName();
  const t = useT();
  if (!listings.length) return null;
  return (
    <div data-mods="rows" className={stack ? "grid gap-y-1" : rowGrid}>
      {listings.map((listing) => (
        <StoreRow
          key={listing.key}
          id={"mod-" + listing.key}
          to={listing.href}
          icon={listing.icon}
          name={listing.name}
          summary={
            <>
              {showApp && (
                <>
                  <span className="font-medium text-[var(--b-text-primary)]">
                    {appName(listing.app as ModAppId)}
                  </span>
                  {" · "}
                </>
              )}
              {stripHighlights(listing.summary)}
              {listing.suffix ? " · " + listing.suffix : ""}
            </>
          }
          action={t("store.viewDetails")}
        />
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
  const t = useT();
  const listings: ModListing[] = list.map((mod) => {
    const name = copy.name(mod.id);
    return {
      key: mod.id,
      app: mod.app,
      name,
      summary: summaries?.[mod.id] ?? copy.summary(mod.id),
      suffix: withdrawnMods.has(mod.id)
        ? t("store.modDetail.unavailable", { name })
        : undefined,
      href: modHref(path, mod),
      icon: <ModIcon mod={mod} />,
    };
  });
  return <ModListingRows listings={listings} showApp={showApp} stack={stack} />;
}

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

export function AppModList({
  list,
  summaries,
  few,
  compact = [],
}: {
  compact?: readonly Mod[];
  list: readonly Mod[];
  summaries?: ModSummaries | undefined;
  few?: ReactNode;
}) {
  if (compact.length) {
    const available = modsInOrder(list.filter((mod) => !compact.includes(mod)));
    return (
      <ModCards
        large={available.slice(0, largeModCount)}
        small={[...available.slice(largeModCount), ...compact]}
        summaries={summaries}
      />
    );
  }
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
