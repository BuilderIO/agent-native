import { useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";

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
  modPoster,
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

function ModTile({
  mod,
  summary,
  still,
}: {
  mod: Mod;
  still: boolean;
  summary?: string | undefined;
}) {
  const path = useStorePath();
  const copy = useModCopy();
  const t = useT();
  const image = still ? modImage(mod) : modCardPoster(mod);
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
      video={still ? undefined : modCardVideo(mod)}
      {...("width" in mod ? { dimensions: mod } : {})}
    />
  );
}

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

export function ModPromoGrid({
  list,
  summaries,
  stills = [],
}: {
  list: readonly Mod[];
  stills?: readonly Mod[];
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
          <ModTile
            still={stills.includes(mod)}
            mod={mod}
            summary={summaries?.[mod.id]}
          />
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

export function ModCards({
  large,
  small = [],
  summaries,
  stills = [],
}: {
  large: readonly Mod[];
  small?: readonly Mod[];
  stills?: readonly Mod[];
  summaries?: ModSummaries | undefined;
}) {
  return (
    <div className="flex flex-col gap-4">
      {large.length > 0 && (
        <ModPromoGrid list={large} stills={stills} summaries={summaries} />
      )}
      <ModRows list={small} summaries={summaries} />
    </div>
  );
}

export function AppModList({
  list,
  summaries,
  few,
  used,
}: {
  used?: ReadonlySet<string> | undefined;
  list: readonly Mod[];
  summaries?: ModSummaries | undefined;
  few?: ReactNode;
}) {
  if (used?.size) {
    const seen = (src?: string) => used.has(src?.split("?")[0] ?? "");
    const repeated = list.filter((mod) => seen(modPoster(mod)));
    if (repeated.length) {
      const fresh = modsInOrder(list.filter((mod) => !repeated.includes(mod)));
      // Fill spare cards with a different still instead of replaying a workflow.
      const stills =
        list.length > largeModCount
          ? repeated
              .filter((mod) => modImage(mod) && !seen(modImage(mod)))
              .slice(0, Math.max(0, largeModCount - fresh.length))
          : [];
      return (
        <ModCards
          large={[...fresh.slice(0, largeModCount), ...stills]}
          stills={stills}
          small={[
            ...fresh.slice(largeModCount),
            ...repeated.filter((mod) => !stills.includes(mod)),
          ]}
          summaries={summaries}
        />
      );
    }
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
