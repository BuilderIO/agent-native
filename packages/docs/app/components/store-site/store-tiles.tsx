import { useT } from "@agent-native/core/client/i18n";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Link } from "react-router";

import { type App, appScreenshots } from "./store-content";
import { listingText } from "./store-listing-copy";
import type { TileTheme } from "./store-palettes";
import { Rail } from "./store-rail";
import { useFeaturedShelf } from "./store-shelf";
import { useStorePath } from "./store-site-flag";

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

export function FeatureCard({
  to,
  theme,
  name,
  summary,
  image,
  dimensions,
  eager = false,
  placement,
  closeUp,
  badge,
  action,
}: {
  to: string;
  theme: TileTheme;
  name: string;
  summary: string;
  image: string;
  dimensions?: { width: number; height: number };
  eager?: boolean;
  placement?: "home" | "discover";
  closeUp?: ReactNode;
  badge?: ReactNode;
  action: string;
}) {
  const featured = placement === "discover";
  return (
    <Link
      data-an-prefetch="viewport"
      to={to}
      className={`group @container block h-full overflow-hidden rounded-2xl bg-linear-to-br no-underline hover:no-underline ${theme.surface}`}
    >
      <div
        className={`flex h-full ${featured ? "relative flex-col gap-4 px-4 pt-4 @min-[390px]:min-h-[clamp(255px,30cqw,300px)] @min-[390px]:justify-center @min-[390px]:py-6 @min-[390px]:ps-[5%] @min-[390px]:pe-[calc(60%+clamp(16px,3cqw,32px))]" : "min-h-[215px] items-center justify-between gap-[3cqw] p-[5cqw] @min-[470px]:min-h-[255px]"} ${closeUp ? "@max-[500px]:flex-col-reverse @max-[500px]:gap-5" : ""}`}
      >
        <div
          className={`flex ${featured ? "" : "w-[44%]"} min-w-0 flex-col items-start gap-3 ${closeUp ? "@max-[500px]:w-full" : ""}`}
        >
          <h3 className="m-0 flex items-center gap-3 text-[clamp(14px,5.5cqw,32px)] font-bold leading-[1.08] tracking-[-0.035em] [overflow-wrap:anywhere]">
            {closeUp && badge}
            {name}
          </h3>
          <p
            className={`m-0 text-[clamp(13px,3cqw,16px)] leading-snug ${featured ? "@max-[390px]:min-h-[2lh]" : ""}`}
          >
            {summary}
          </p>
          <span
            className={`mt-1 max-w-full rounded-full px-4 py-1.5 text-sm font-semibold ${theme.action}`}
          >
            {action}
          </span>
        </div>
        <div
          className={`${featured ? "relative mt-auto aspect-[2/1] @min-[390px]:absolute @min-[390px]:end-[4%] @min-[390px]:top-[11%] @min-[390px]:h-[89%] @min-[390px]:w-[56%] @min-[390px]:aspect-auto" : "relative w-[53%]"} min-w-0 motion-safe:transition-transform motion-safe:group-hover:scale-[1.025] ${closeUp ? "@max-[500px]:w-full" : ""}`}
        >
          {closeUp ?? (
            <StoreScreenshot
              hero={eager}
              src={image}
              width={dimensions?.width}
              height={dimensions?.height}
              alt=""
              className={
                featured
                  ? "absolute inset-0 block size-full rounded-t-lg object-cover object-top shadow-xl"
                  : `mx-auto block max-w-full rounded-lg shadow-xl ${placement === "home" ? "max-h-[30cqw]" : "max-h-[40cqw]"}`
              }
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
export function PromoTile({
  app,
  theme,
  eager,
  placement,
}: {
  app: App;
  theme: TileTheme;
  eager?: boolean;
  placement?: "home" | "discover";
}) {
  const t = useT();
  const path = useStorePath();
  return (
    <FeatureCard
      to={path("/apps/store/" + app.id)}
      theme={theme}
      name={app.name}
      summary={listingText(app.id, t).tagline}
      image={appScreenshots(app)[0]?.src ?? asset + app.icon}
      dimensions={appScreenshots(app)[0]}
      eager={eager}
      placement={placement}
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
          {listingText(app.id, t).tagline}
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
  headingId,
  action,
  children,
}: {
  title: string;
  headingId?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const id = useId();
  const heading = headingId ?? id;
  return (
    <section className="flex flex-col gap-4" aria-labelledby={heading}>
      <div className="flex items-center justify-between gap-4">
        <h2
          id={heading}
          tabIndex={headingId ? -1 : undefined}
          className="m-0 scroll-mt-20 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]"
        >
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const rowGrid = "grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3";

export function FeaturedApps({ discover = false }: { discover?: boolean }) {
  const { tiles, rows } = useFeaturedShelf();
  return (
    <>
      <Rail featured={discover}>
        {tiles.map(({ item: app, theme }, index) => (
          <PromoTile
            key={app.id}
            app={app}
            theme={theme}
            placement={discover ? "discover" : "home"}
            eager={discover && index === 0}
          />
        ))}
      </Rail>
      {!discover && <AppRows list={rows} scroll />}
    </>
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
