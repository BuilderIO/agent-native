import { useT } from "@agent-native/core/client/i18n";
import {
  Command,
  CommandInput,
  CommandEmpty,
  CommandItem,
  CommandList,
} from "@agent-native/toolkit/ui/command";
import { IconChevronDown, IconCheck } from "@tabler/icons-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";

import { useShellSettled } from "../../shell-ready";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { type AppGroupId, appGroups, apps } from "./store-content";
import {
  AppBadge,
  hasManyMods,
  leadMods,
  ModPromoGrid,
  ModRows,
  useAppName,
} from "./store-mod-rows";
import { useModCopy } from "./store-mods-copy";
import {
  type Mod,
  type ModAppId,
  modAppIds,
  modsInGroup,
  publicMods,
} from "./store-mods-data";
import { MakeModAction } from "./store-open";
import { isModNameMatch, matchesSearch, useModSearch } from "./store-search";
import { highlightMod } from "./store-section-nav";
import { useStorePath } from "./store-site-flag";
import { Shelf } from "./store-tiles";

export {
  AppModList,
  DiscoverMods,
  isPromoMod,
  ModCards,
  ModIcon,
  ModPromoGrid,
  ModRows,
} from "./store-mod-rows";
export { ModHost, ReviewMods, StoreMods } from "./store-app-mods";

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
        className="inline-flex min-w-0 max-w-full cursor-pointer items-center gap-2 rounded-[var(--b-radius)] border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-3.5 py-1.5 text-sm font-medium text-[var(--b-text-primary)] max-sm:min-h-11"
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
