import { useT } from "@agent-native/core/client/i18n";
import { IconChevronRight } from "@tabler/icons-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router";

import { type App, appScreenshots, featuredApps } from "./store-content";
import { Rail } from "./store-rail";
import { useStorePath } from "./store-site-flag";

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

export function StoreScreenshot({
  hero,
  ...props
}: Omit<ComponentProps<"img">, "loading" | "decoding"> & {
  alt: string;
  hero: boolean;
}) {
  return <img {...props} loading={hero ? "eager" : "lazy"} decoding="async" />;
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
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}

const tones: Record<string, string> = {
  photocraft: "from-[#07303e] to-[#196e7d] text-white",
  figcraft: "from-[#c8efeb] to-[#94d9ed] text-[#0e3c56]",
  hyperframes: "from-[#ffdfb5] to-[#ffaf94] text-[#4c251f]",
  calendar: "from-[#ffe5cb] to-[#ffae9b] text-[#581b21]",
  mail: "from-[#dbefff] to-[#8fbcff] text-[#092858]",
  t3: "from-[#43267a] to-[#9779f5] text-white",
  opencode: "from-[#173672] to-[#3675b3] text-white",
  dbeaver: "from-[#28224c] to-[#5255a9] text-white",
  "super-productivity": "from-[#baf5df] to-[#6cd7c7] text-[#073c36]",
  plannotator: "from-[#d4f5ff] to-[#7ac5fb] text-[#103354]",
};
export function FeatureCard({
  to,
  art,
  name,
  summary,
  image,
  dimensions,
  eager = false,
  closeUp,
  badge,
  action,
}: {
  to: string;
  art: string;
  name: string;
  summary: string;
  image: string;
  dimensions?: { width: number; height: number };
  eager?: boolean;
  closeUp?: ReactNode;
  badge?: ReactNode;
  action: string;
}) {
  return (
    <Link
      data-an-prefetch="viewport"
      to={to}
      className={`group @container block h-full overflow-hidden rounded-2xl bg-linear-to-br no-underline hover:no-underline ${tones[art] ?? "from-[#dedcff] to-[#aca5fa] text-[#242052]"}`}
    >
      <div
        className={`flex h-full min-h-[215px] items-center justify-between gap-[3cqw] p-[5cqw] @min-[470px]:min-h-[255px] ${closeUp ? "@max-[500px]:flex-col-reverse @max-[500px]:gap-5" : ""}`}
      >
        <div
          className={`flex w-[44%] min-w-0 flex-col items-start gap-3 ${closeUp ? "@max-[500px]:w-full" : ""}`}
        >
          <h3 className="m-0 flex items-center gap-3 text-[clamp(14px,5.5cqw,32px)] font-bold leading-[1.08] tracking-[-0.035em] [overflow-wrap:anywhere]">
            {closeUp && badge}
            {name}
          </h3>
          <p className="m-0 text-[clamp(13px,3cqw,16px)] leading-snug">
            {summary}
          </p>
          <span className="mt-1 max-w-full rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-black">
            {action}
          </span>
        </div>
        <div
          className={`relative w-[53%] min-w-0 motion-safe:transition-transform motion-safe:group-hover:scale-[1.025] ${closeUp ? "@max-[500px]:w-full" : ""}`}
        >
          {closeUp ?? (
            <StoreScreenshot
              hero={eager}
              src={image}
              width={dimensions?.width}
              height={dimensions?.height}
              alt=""
              className="mx-auto block max-h-[40cqw] max-w-full rounded-lg shadow-xl"
            />
          )}
          {!closeUp && badge && (
            <div className="absolute -bottom-3 -start-2">{badge}</div>
          )}
        </div>
      </div>
    </Link>
  );
}
export function PromoTile({ app, eager }: { app: App; eager?: boolean }) {
  const t = useT();
  const path = useStorePath();
  return (
    <FeatureCard
      to={path("/apps/store/" + app.id)}
      art={app.id}
      name={app.name}
      summary={t(`store.summaries.${app.id}`)}
      image={appScreenshots(app)[0]?.src ?? asset + app.icon}
      dimensions={appScreenshots(app)[0]}
      eager={eager}
      action={t("store.view")}
    />
  );
}
export function AppRow({ app }: { app: App }) {
  const t = useT();
  const storePath = useStorePath();
  return (
    <Link
      data-an-prefetch="viewport"
      to={storePath("/apps/store/" + app.id)}
      className="group @container flex min-w-0 items-center gap-3 rounded-xl p-2.5 text-[var(--b-text-primary)] no-underline transition-colors hover:bg-[var(--b-bg-raised)] hover:no-underline"
    >
      <AppIcon app={app} size={52} />
      <span className="min-w-0 flex-1">
        <span className="block break-normal hyphens-none text-[15px] font-semibold tracking-[-0.01em]">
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
  onSeeAll?: (() => void) | undefined;
  children: ReactNode;
}) {
  const t = useT();
  const heading = useId();
  return (
    <section className="flex flex-col gap-4" aria-labelledby={heading}>
      <div className="flex items-center justify-between gap-4">
        <h2
          id={heading}
          className="m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]"
        >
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

export const rowGrid = "grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3";

export function FeaturedApps({ eager = false }: { eager?: boolean }) {
  return (
    <Rail>
      {featuredApps.map((app, index) => (
        <PromoTile key={app.id} app={app} eager={eager && index < 2} />
      ))}
    </Rail>
  );
}

export function AppRows({
  list,
  scroll = false,
}: {
  list: App[];
  scroll?: boolean;
}) {
  const rows = list.map((app) => <AppRow key={app.id} app={app} />);
  if (!rows.length) return null;
  return scroll ? (
    <Rail compact>{rows}</Rail>
  ) : (
    <div data-app-rows="" className={rowGrid}>
      {rows}
    </div>
  );
}

export const promoGrid = "grid gap-4 md:grid-cols-2";
