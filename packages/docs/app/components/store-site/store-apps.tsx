import { useState } from "react";
import {
  IconArrowLeft,
  IconArrowUpRight,
  IconSearch,
} from "@tabler/icons-react";
import { GridInner, PageSection } from "../website-redesign/page-grid";
import { Button } from "../website-redesign/ds/button";
import { type App, apps } from "./store-content";
import { FigCraftBeforeAfter } from "./store-before-after";

const base = "/apps";
const asset = "/store-preview";
const featured = [
  "figcraft",
  "filmcraft",
  "photocraft",
  "designcraft",
  "lightcraft",
  "effectcraft",
];
const captures = [...featured, "wordcraft"];
const title =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
const muted = "m-0 text-[15px] leading-[1.45] text-[var(--b-text-secondary)]";
const panel =
  "flex flex-col gap-6 px-[var(--b-hero-px)] py-[var(--spacing-12)]";
const tile =
  "group flex min-w-0 gap-4 text-[var(--b-text-primary)] no-underline";
const mods = [
  [
    "device-frame",
    "Device frame",
    "Preview your layout on a phone.",
    "figcraft",
  ],
  [
    "alignment-grid",
    "Alignment grid",
    "Check spacing against a grid.",
    "photocraft",
  ],
  [
    "layout-guides",
    "Layout guides",
    "Drag guides onto the canvas.",
    "figcraft",
  ],
  [
    "original-tabs",
    "Use Agent Native tabs",
    "Open each file in its own tab.",
    "figcraft",
  ],
  [
    "independent-theme",
    "Match launcher theme",
    "Sync light and dark modes.",
    "t3",
  ],
  ["stay", "Stay put", "Keep threads in your main list.", "t3"],
] as const;

function appUrl(app: App) {
  return "/apps/store/" + app.id;
}

function Icon({ app }: { app: App }) {
  return (
    <img
      src={asset + "/icons/" + app.icon}
      width={42}
      height={42}
      alt=""
      className="size-[42px] shrink-0 rounded-[10px] object-contain"
    />
  );
}

function AppCard({ app, large = false }: { app: App; large?: boolean }) {
  return (
    <a href={appUrl(app)} className={tile + " flex-col"}>
      {large && (
        <div className="overflow-hidden rounded-xl border border-solid border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)]">
          <img
            src={asset + "/apps/" + app.id + ".webp"}
            width={1280}
            height={800}
            alt={app.name + " workspace"}
            className="block aspect-[8/5] w-full object-cover motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-[1.025]"
          />
        </div>
      )}
      <div className="flex items-start gap-3">
        <Icon app={app} />
        <div className="min-w-0">
          <h3 className="m-0 mb-1 text-[18px] font-medium leading-tight tracking-[-0.02em] underline-offset-4 group-hover:underline">
            {app.name}
          </h3>
          <p className={muted}>{app.summary}</p>
        </div>
      </div>
    </a>
  );
}

export function AppGrid() {
  return (
    <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
      {featured
        .map((id) => apps.find((app) => app.id === id))
        .map((app) => app && <AppCard key={app.id} app={app} large />)}
    </div>
  );
}

export function ModGrid({ filter }: { filter?: string }) {
  return (
    <div className="grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
      {mods
        .filter((item) => !filter || item[3] === filter)
        .map(([icon, name, note, target]) => {
          const app = apps.find((a) => a.id === target);
          if (!app) return null;
          const content = (
            <>
              <img
                src={asset + "/icons/" + icon + ".svg"}
                width={56}
                height={56}
                alt=""
                className="size-14 shrink-0 rounded-[14px] shadow-sm"
              />
              <div>
                <h3 className="m-0 mb-1 text-[17px] leading-tight font-medium tracking-[-0.015em] group-hover:underline underline-offset-4">
                  {name}
                </h3>
                <p className={muted}>{note}</p>
                <span className="mt-2 block text-[13px] text-[var(--b-text-secondary)]">
                  {app.name}
                </span>
              </div>
            </>
          );
          return filter ? (
            <div key={icon} className="flex gap-4">
              {content}
            </div>
          ) : (
            <a key={icon} href={appUrl(app) + "#mods"} className={tile}>
              {content}
            </a>
          );
        })}
    </div>
  );
}

export function StoreApps() {
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  const results = apps
    .filter((app) =>
      term
        ? [app.name, app.summary, app.category]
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
                Apps
              </h1>
              <p className={muted}>
                Explore {apps.length} open-source apps. Desktop support varies
                by app.
              </p>
            </div>
            <label className="flex w-full items-center gap-3 rounded-lg border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] px-4 py-3 focus-within:ring-2 sm:w-[320px]">
              <IconSearch size={20} aria-hidden />
              <input
                aria-label="Search apps"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search apps"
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
            {term ? results.length + " results" : "More apps"}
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
              Clear search
            </button>
          )}
        </GridInner>
      </PageSection>
      {!term && (
        <PageSection gridLines="edges" id="mods">
          <GridInner className={panel}>
            <h2 className={title}>Mod Store</h2>
            <ModGrid />
          </GridInner>
        </PageSection>
      )}
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <h2 className={title}>Build an app with the framework</h2>
          <p className={muted}>
            Start with a working template for <a href="/apps/mail">Mail</a>,{" "}
            <a href="/apps/calendar">Calendar</a>,{" "}
            <a href="/apps/content">Content</a> or{" "}
            <a href="/apps/design">Design</a>.
          </p>
          <a href="/docs/getting-started" className="self-start underline">
            Get started
          </a>
        </GridInner>
      </PageSection>
    </div>
  );
}

export function AppDetail({ app }: { app: App }) {
  const hasMods = mods.some((m) => m[3] === app.id);
  return (
    <div className="builder-brand-tokens font-[family-name:var(--b-font-sans)] text-[var(--b-text-primary)]">
      <PageSection gridLines="edges">
        <GridInner className={panel}>
          <a
            className="inline-flex items-center gap-2 self-start text-sm"
            href={base}
          >
            <IconArrowLeft size={16} />
            All apps
          </a>
          <div className="flex items-center gap-4">
            <Icon app={app} />
            <h1 className="m-0 text-[length:var(--b-hero-title-size)] font-medium leading-tight tracking-[-0.035em]">
              {app.name}
            </h1>
          </div>
          <p className="m-0 text-xl">{app.summary}</p>
          <p className={muted}>
            {app.category} ·{" "}
            {app.version
              ? "Desktop preview · " + app.version
              : app.url
                ? "Web app"
                : app.id === "t3"
                  ? "Desktop preview"
                  : "Source project"}
          </p>
          <div className="flex flex-wrap items-center gap-6">
            {app.url ? (
              <Button href={app.url} variant="cta">
                Open {app.name}
              </Button>
            ) : app.version || app.id === "t3" ? (
              <Button href="/download" variant="cta" icon={null}>
                Download Agent Native
              </Button>
            ) : null}
            <a className="inline-flex gap-2 items-center" href={app.source}>
              View source <IconArrowUpRight size={16} />
            </a>
          </div>
          {captures.includes(app.id) && (
            <img
              src={asset + "/apps/" + app.id + ".webp"}
              width={1280}
              height={800}
              alt={app.name + " editor"}
              className="w-full h-auto rounded-xl border border-solid border-[var(--b-border-subtle)]"
            />
          )}
          {hasMods && (
            <>
              <h2 className={title + " scroll-mt-24"} id="mods">
                Mods for {app.name}
              </h2>
              <ModGrid filter={app.id} />
            </>
          )}
          {app.id === "figcraft" && (
            <>
              <p className={muted}>
                Product preview · Add a palette switcher with Claude.
              </p>
              <FigCraftBeforeAfter />
            </>
          )}
          <h2 className={title}>More to explore</h2>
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
