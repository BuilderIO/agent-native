import { useT } from "@agent-native/core/client/i18n";
import { IconArrowRight, IconChevronDown } from "@tabler/icons-react";
import { Link, useSearchParams } from "react-router";

import { apps } from "./store-content";
import { CodeLight } from "./store-demo-hero";
import { ModPreview } from "./store-mod-previews";
import { useModCopy } from "./store-mods-copy";
import {
  type Mod,
  type ModAppId,
  modAppIds,
  mods,
  modsForApp,
} from "./store-mods-data";
import { OpenInApp } from "./store-open";
import { MacDownload } from "./store-parts";
import { useStorePath } from "./store-site-flag";
import { AppIcon, TileFrame, tint } from "./store-tiles";

export { mods };

// The desktop app's own launcher icons for the apps the website has no Store
// entry for.
const desktopIcons: Partial<Record<ModAppId, string>> = {
  meetings: "meetings",
  tasks: "tasks",
};

function AppBadge({ app, size }: { app: ModAppId; size: number }) {
  const desktopIcon = desktopIcons[app];
  if (desktopIcon || app === "agent-native")
    return (
      <img
        loading="lazy"
        decoding="async"
        src={
          desktopIcon
            ? `/store-preview/icons/app-${desktopIcon}.png`
            : "/agent-native-icon-dark.svg"
        }
        width={size}
        height={size}
        alt=""
        className={`shrink-0 rounded-[22%] object-contain ${desktopIcon ? "" : "bg-black p-2"}`}
        style={{ width: size, height: size }}
      />
    );
  const storeApp = apps.find((entry) => entry.id === app);
  return storeApp ? <AppIcon app={storeApp} size={size} /> : null;
}

// Mod tile: a crop of the real feature on a tint, or a miniature of the
// feature's UI when there is no screenshot yet. Owning app below, like the
// desktop Store.
export function ModTile({ mod, index }: { mod: Mod; index: number }) {
  const storePath = useStorePath();
  const copy = useModCopy();
  const appName = copy.appName;
  return (
    <TileFrame
      to={storePath("/apps", "?tab=mods&mod=" + mod.id)}
      tintClass={tint(index + 2)}
      preview={
        mod.id === "simple-sidebar" ? (
          <div className="wt-mini wt-pin" aria-hidden>
            <CodeLight installed />
          </div>
        ) : mod.shot ? (
          <img
            src={`/store-preview/mods/${mod.id}.webp`}
            width={960}
            height={600}
            loading="lazy"
            decoding="async"
            alt=""
            className="absolute inset-4 size-[calc(100%-2rem)] rounded-lg border border-solid border-black/5 bg-white object-cover object-left-top shadow-lg motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-0.5"
          />
        ) : (
          <ModPreview
            mod={mod}
            fallback={<AppBadge app={mod.app} size={84} />}
          />
        )
      }
      icon={<AppBadge app={mod.app} size={40} />}
      caption={appName(mod.app)}
      name={copy.name(mod.id)}
    >
      {copy.summary(mod.id)}
    </TileFrame>
  );
}

function ModGrid({ list, cols }: { list: readonly Mod[]; cols: string }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${cols}`}>
      {list.map((mod, index) => (
        <ModTile key={mod.id} mod={mod} index={index} />
      ))}
    </div>
  );
}

// Store Mods tab: every real mod, filtered by app with the All apps dropdown.
export function ModsBrowser() {
  const t = useT();
  const copy = useModCopy();
  const appName = copy.appName;
  const [params, setParams] = useSearchParams();
  const selected = mods.find((mod) => mod.id === params.get("mod"));
  const query = selected ? "" : (params.get("q") ?? "");
  const appId =
    selected?.app ?? modAppIds.find((id) => id === params.get("app")) ?? "all";
  // Desktop excludes Team Chat and Tasks from both its filters and mod listings.
  const availableOnDesktop = appId !== "chat" && appId !== "tasks";
  function setAppId(id: string) {
    const next = new URLSearchParams(params);
    next.delete("mod");
    next.delete("q");
    if (id === "all") next.delete("app");
    else next.set("app", id);
    setParams(next, { preventScrollReset: true });
  }
  const term = query.trim().toLowerCase();
  const list = (appId === "all" ? mods : modsForApp(appId)).filter(
    (mod) =>
      !term ||
      [copy.name(mod.id), copy.summary(mod.id), appName(mod.app)]
        .join(" ")
        .toLowerCase()
        .includes(term),
  );
  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
          {t("store.modsShelf")}
        </h2>
        <div className="flex max-w-full flex-wrap items-center gap-3">
          <span className="relative inline-flex max-w-full">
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
          {availableOnDesktop &&
            (selected ? (
              <OpenInApp type="mod" id={selected.id} />
            ) : (
              <OpenInApp
                type="mods"
                app={appId === "all" ? undefined : appId}
                query={query}
              />
            ))}
        </div>
      </div>
      {term && (
        <div className="flex flex-wrap items-center gap-3">
          <span className="break-all">
            {t("store.results")} · {list.length} · {query}
          </span>
          <button
            type="button"
            className="cursor-pointer bg-transparent underline"
            onClick={() => setAppId(appId)}
          >
            {t("store.clear")}
          </button>
        </div>
      )}
      {selected && (
        <article className="grid gap-6 rounded-2xl border border-solid border-[var(--b-border-default)] p-5 md:grid-cols-2">
          <div
            className={`relative aspect-[16/10] overflow-hidden rounded-xl bg-linear-to-br ${tint(2)}`}
          >
            {selected.shot ? (
              <img
                src={`/store-preview/mods/${selected.id}.webp`}
                width={960}
                height={600}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 size-full object-contain"
              />
            ) : (
              <ModPreview
                mod={selected}
                fallback={<AppBadge app={selected.app} size={104} />}
              />
            )}
          </div>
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
            <MacDownload />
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
      <ModGrid list={list} cols="lg:grid-cols-4" />
    </section>
  );
}

// Detail page: only the mods that belong to this app.
export function StoreMods({ appId }: { appId: string }) {
  const t = useT();
  const storePath = useStorePath();
  const list = modsForApp(appId);
  if (!list.length) return null;
  return (
    <section className="flex flex-col gap-4">
      <h3 className="m-0 text-xl font-medium tracking-tight">
        <Link
          to={storePath("/apps", "?tab=mods&app=" + appId)}
          className="inline-flex items-center gap-2.5 text-[var(--b-text-primary)] no-underline hover:no-underline"
        >
          {t("guides.mods")} <IconArrowRight size={18} aria-hidden />
        </Link>
      </h3>
      <ModGrid list={list} cols="lg:grid-cols-3" />
    </section>
  );
}
