import { useLocale, useT } from "@agent-native/core/client/i18n";
import { IconChevronRight } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { type App, appScreenshots, groupForApp } from "./store-content";
import { CodeLight } from "./store-demo-hero";
import { storeDetailPath } from "./store-site-flag";

// Pastel tile tints from the desktop Store. Cycled by position in a row.
export const tints = [
  "from-[#ece9ff] to-[#c9c2ff]",
  "from-[#d9f6ee] to-[#a8dfe9]",
  "from-[#ffeed8] to-[#fbc9ad]",
  "from-[#ffe1ef] to-[#f2b4d2]",
  "from-[#e3f1ff] to-[#b7d6f7]",
  "from-[#eaf6d6] to-[#c5e39b]",
];
export const tint = (index: number) => tints.at(index % tints.length) ?? "";

const asset = "/store-preview/icons/";
const pill =
  "hidden @min-[330px]:inline-flex shrink-0 items-center rounded-full px-3.5 py-1.5 text-sm font-medium";

export function appPath(app: App, locale: string) {
  return storeDetailPath(sitePathForLocale("/apps/store/" + app.id, locale));
}

export function AppIcon({ app, size }: { app: App; size: number }) {
  return (
    <img
      loading="lazy"
      decoding="async"
      src={asset + app.icon}
      width={size}
      height={size}
      alt=""
      className="shrink-0 rounded-[22%] object-contain"
      style={{ width: size, height: size }}
    />
  );
}

// Tile frame: gradient preview on top, icon + caption + name + action below.
export function TileFrame({
  to,
  tintClass,
  preview,
  icon,
  caption,
  name,
  action,
  children,
}: {
  to: string;
  tintClass: string;
  preview: ReactNode;
  icon: ReactNode;
  caption: string;
  name: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Link
      to={to}
      className="group @container flex min-w-0 flex-col overflow-hidden rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] text-[var(--b-text-primary)] no-underline transition-shadow hover:no-underline hover:shadow-lg"
    >
      <div
        className={`relative aspect-[16/10] overflow-hidden bg-linear-to-br ${tintClass}`}
      >
        {preview}
      </div>
      <div className="flex items-center gap-3 px-4 pt-4">
        {icon}
        <div className="min-w-0 flex-1">
          <p className="m-0 truncate text-xs text-[var(--b-text-secondary)]">
            {caption}
          </p>
          <h3 className="m-0 [overflow-wrap:anywhere] text-base leading-tight font-semibold tracking-[-0.01em]">
            {name}
          </h3>
        </div>
        {action}
      </div>
      <p className="m-0 line-clamp-2 px-4 pb-4 pt-3 text-sm leading-snug text-[var(--b-text-secondary)]">
        {children}
      </p>
    </Link>
  );
}

export function PromoTile({ app, tintClass }: { app: App; tintClass: string }) {
  const t = useT();
  const { locale } = useLocale();
  const shot = appScreenshots(app).at(0);
  return (
    <TileFrame
      to={appPath(app, locale)}
      tintClass={tintClass}
      preview={
        app.id === "t3" ? (
          <div className="wt-mini" aria-hidden>
            <CodeLight installed />
          </div>
        ) : shot ? (
          <img
            loading="lazy"
            decoding="async"
            src={shot.src}
            width={shot.width}
            height={shot.height}
            alt=""
            className="absolute inset-0 top-6 left-6 h-[calc(100%-1.5rem)] w-[calc(100%-1.5rem)] rounded-tl-lg object-cover object-left-top shadow-xl motion-safe:transition-transform motion-safe:duration-300 group-hover:-translate-y-0.5"
          />
        ) : (
          <div className="absolute inset-0 grid place-items-center">
            <AppIcon app={app} size={96} />
          </div>
        )
      }
      icon={<AppIcon app={app} size={40} />}
      caption={t(`store.${groupForApp(app)}`)}
      name={app.name}
      action={
        <span
          className={`${pill} bg-[color-mix(in_srgb,currentColor_9%,transparent)] text-[var(--b-text-primary)]`}
        >
          {t("store.view")}
        </span>
      }
    >
      {t(`store.summaries.${app.id}`)}
    </TileFrame>
  );
}

// Compact row: pastel icon tile, name, one-line summary, light-blue pill.
export function AppRow({ app, index }: { app: App; index: number }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <Link
      to={appPath(app, locale)}
      className="group @container flex min-w-0 items-center gap-3 rounded-xl p-2.5 text-[var(--b-text-primary)] no-underline transition-colors hover:bg-[var(--b-bg-raised)] hover:no-underline"
    >
      <span
        className={`grid size-14 shrink-0 place-items-center rounded-xl bg-linear-to-br ${tint(index)}`}
      >
        <AppIcon app={app} size={36} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block [overflow-wrap:anywhere] text-[15px] font-semibold tracking-[-0.01em]">
          {app.name}
        </span>
        <span className="line-clamp-2 text-sm leading-snug text-[var(--b-text-secondary)]">
          {t(`store.summaries.${app.id}`)}
        </span>
      </span>
      <span
        className={`${pill} bg-[color-mix(in_srgb,currentColor_9%,transparent)] text-[var(--b-text-primary)]`}
      >
        {t("store.view")}
      </span>
    </Link>
  );
}

export function Shelf({
  title,
  onSeeAll,
  children,
}: {
  title: string;
  onSeeAll?: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-4">
        <h2 className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]">
          {title}
        </h2>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="inline-flex cursor-pointer items-center gap-0.5 border-0 bg-transparent p-0 text-sm font-medium text-[var(--b-text-primary)] hover:opacity-75"
          >
            {t("store.seeAll")}
            <IconChevronRight
              size={16}
              className="rtl:rotate-180"
              aria-hidden
            />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

export const tileGrid = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
export const rowGrid = "grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3";
