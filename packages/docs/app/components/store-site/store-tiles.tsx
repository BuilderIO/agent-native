import "./store-posters.css";
import { useT } from "@agent-native/core/client/i18n";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Link, useLocation } from "react-router";

import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import { appClip } from "./store-app-clips";
import { type App, appScreenshots, homeCatalog } from "./store-content";
import { iconEdge } from "./store-even-icon";
import { listingText } from "./store-listing-copy";
import type { TileTheme } from "./store-palettes";
import { Rail } from "./store-rail";
import { useFeaturedShelf } from "./store-shelf";
import { useStorePath } from "./store-site-flag";
import { StoreVideo } from "./store-video";

const asset = "/store-preview/icons/";
export const storeTitle =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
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

const copyWidths = [640, 960, 1400];

// Smaller copies sit next to the original as name-640.webp and so on. Only the
// Featured and Mods header pictures and the app clips' stills have them.
export function smallerCopies(src: string, width: number) {
  const copies = copyWidths
    .filter((size) => size < width)
    .map((size) => src.replace(/\.(webp|png)/, `-${size}.webp`) + ` ${size}w`);
  if (width <= 1400) copies.push(`${src} ${width}w`);
  return copies.join(", ");
}

const heroSizes = "(min-width: 1280px) 684px, (min-width: 480px) 52vw, 80vw";
const cardSizes = "(min-width: 1280px) 310px, (min-width: 640px) 26vw, 47vw";

export function AppIcon({
  app,
  size,
}: {
  app: Pick<App, "id" | "icon">;
  size: number;
}) {
  return (
    <img
      loading="lazy"
      decoding="async"
      src={asset + app.icon}
      width={size}
      height={size}
      alt=""
      className={
        "shrink-0 object-contain " +
        (app.id === "immich" ? "rounded-[22%] " : "") +
        iconEdge
      }
      style={{ width: size, height: size }}
    />
  );
}

/** An app’s icon over the bottom corner of a picture. The parent is `relative`. */
export function CornerBadge({ children }: { children: ReactNode }) {
  return (
    <div className="absolute -bottom-3 -start-2 @max-[500px]:-bottom-8 @max-[500px]:start-0 @max-[500px]:origin-bottom-left @max-[500px]:scale-[0.67]">
      {children}
    </div>
  );
}

export function FeatureCard({
  to,
  theme,
  name,
  summary,
  image,
  imageAlt = "",
  video,
  dimensions,
  srcSet,
  eager = false,
  carousel,
  hero = false,
  closeUp,
  badge,
  action,
}: {
  to: string;
  theme: TileTheme;
  name: string;
  summary: string;
  image: string;
  imageAlt?: string;
  video?: StoreClip | undefined;
  dimensions?: { width: number; height: number };
  srcSet?: string | undefined;
  eager?: boolean;
  carousel?: boolean;
  hero?: boolean;
  closeUp?: ReactNode;
  badge?: ReactNode;
  action: string;
}) {
  // The playback button can't sit inside a link, so a card with a clip is
  // covered by its title's link instead.
  const title = video ? (
    <Link
      data-an-prefetch="viewport"
      to={to}
      className="text-inherit no-underline after:absolute after:inset-0 after:z-10 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2"
    >
      {name}
    </Link>
  ) : (
    name
  );
  if (hero) {
    const poster = {
      "data-art": theme.finish,
      style: theme.style,
      className:
        "store-poster group @container block h-full overflow-hidden rounded-[14px] no-underline hover:no-underline",
    };
    const content = (
      <div className="store-hero">
        <h3 className="[&:lang(ja)]:[word-break:auto-phrase] [&:lang(ja)]:[overflow-wrap:anywhere]">
          {title}
        </h3>
        <p className="[&:lang(ja)]:[word-break:auto-phrase] [&:lang(ja)]:[overflow-wrap:anywhere]">
          {summary}
        </p>
        <span className="store-hero-action">{action}</span>
        {video ? (
          <div className="store-hero-picture pointer-events-none">
            <StoreVideo
              clip={video}
              poster={image}
              alt=""
              tile
              hero={eager}
              zoom={false}
              fill
              srcSet={srcSet}
              sizes={srcSet && heroSizes}
            />
          </div>
        ) : (
          <StoreScreenshot
            hero={eager}
            fetchPriority={eager ? "high" : undefined}
            srcSet={srcSet}
            sizes={srcSet && heroSizes}
            src={image}
            width={dimensions?.width}
            height={dimensions?.height}
            alt={imageAlt}
            className="store-hero-picture"
          />
        )}
      </div>
    );
    return video ? (
      <div {...poster}>{content}</div>
    ) : (
      <Link data-an-prefetch="viewport" to={to} {...poster}>
        {content}
      </Link>
    );
  }
  // The tallest a picture or clip gets, in cqw. The width follows from its shape.
  const tallest = carousel ? 30 : 40;
  const card = {
    "data-art": theme.finish,
    style: theme.style,
    className:
      "store-poster group @container block h-full overflow-hidden rounded-2xl no-underline hover:no-underline",
  };
  const content = (
    <div
      className={`flex h-full min-h-[215px] items-center justify-between gap-[3cqw] p-[5cqw] @min-[470px]:min-h-[255px] ${closeUp ? "@max-[500px]:flex-col-reverse @max-[500px]:gap-5" : ""}`}
    >
      <div
        className={`flex w-[44%] min-w-0 flex-col items-start gap-3 ${closeUp ? "@max-[500px]:w-full" : ""}`}
      >
        <h3 className="m-0 flex items-center gap-3 text-[clamp(14px,5.5cqw,32px)] font-bold leading-[1.08] tracking-[-0.035em] [overflow-wrap:anywhere] [&:lang(ja)]:[word-break:auto-phrase]">
          {closeUp && badge}
          {title}
        </h3>
        <p className="m-0 text-[clamp(13px,3cqw,16px)] leading-snug [&:lang(ja)]:[word-break:auto-phrase] [&:lang(ja)]:[overflow-wrap:anywhere]">
          {summary}
        </p>
        <span className="mt-1 max-w-full rounded-full bg-white px-4 py-1.5 text-sm font-semibold text-inherit">
          {action}
        </span>
      </div>
      <div
        className={`relative w-[53%] min-w-0 ${video ? "pointer-events-none" : "motion-safe:transition-transform motion-safe:group-hover:scale-[1.025]"} ${closeUp ? "@max-[500px]:w-full" : ""}`}
      >
        {video ? (
          <div
            className="mx-auto rounded-lg shadow-xl"
            style={{
              maxWidth: (tallest * video.width) / video.height + "cqw",
            }}
          >
            <StoreVideo
              clip={video}
              poster={image}
              alt=""
              tile
              hero={eager}
              zoom={false}
              srcSet={srcSet}
              sizes={srcSet && cardSizes}
            />
          </div>
        ) : (
          (closeUp ?? (
            <StoreScreenshot
              hero={eager}
              srcSet={srcSet}
              sizes={srcSet && cardSizes}
              src={image}
              width={dimensions?.width}
              height={dimensions?.height}
              alt={imageAlt}
              style={
                dimensions && {
                  maxWidth: `min(100%, ${(tallest * dimensions.width) / dimensions.height}cqw)`,
                }
              }
              className={`mx-auto block max-w-full rounded-lg shadow-xl ${carousel ? "max-h-[30cqw]" : "max-h-[40cqw]"}`}
            />
          ))
        )}
        {!closeUp && badge && <CornerBadge>{badge}</CornerBadge>}
      </div>
    </div>
  );
  return video ? (
    <div {...card} className={card.className + " relative"}>
      {content}
    </div>
  ) : (
    <Link data-an-prefetch="viewport" to={to} {...card}>
      {content}
    </Link>
  );
}
export function PromoTile({
  app,
  theme,
  eager,
  carousel,
  hero,
}: {
  app: App;
  theme: TileTheme;
  eager?: boolean;
  carousel?: boolean;
  hero?: boolean;
}) {
  const t = useT();
  const path = useStorePath();
  const shot = appScreenshots(app).at(0);
  const clip = appClip(app);
  return (
    <FeatureCard
      to={path("/apps/store/" + app.id)}
      theme={theme}
      name={app.name}
      summary={listingText(app.id, t).tagline}
      image={clip?.poster ?? shot?.src ?? asset + app.icon}
      video={clip}
      dimensions={shot}
      srcSet={
        clip
          ? smallerCopies(clip.poster, clip.width)
          : shot && homeCatalog.includes(app)
            ? smallerCopies(shot.src, shot.width)
            : undefined
      }
      eager={eager}
      carousel={carousel}
      hero={hero}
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
          className="m-0 scroll-mt-20 [&#editor-mods]:scroll-mt-32 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]"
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

export function FeaturedApps({ action }: { action?: ReactNode }) {
  const { key } = useLocation();
  const { tiles, rows } = useFeaturedShelf();
  const t = useT();
  const id = useId();
  const cards = tiles.map(({ item: app, theme }, index) => (
    <PromoTile
      key={app.id}
      app={app}
      theme={theme}
      carousel
      hero={!!action}
      eager={!!action && index === 0}
    />
  ));
  // With an action this leads the Apps page: one app at a time, full width.
  return action ? (
    <section aria-labelledby={id}>
      <Rail
        restoreKey={key}
        hero={(controls) => (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h2 id={id} className={storeTitle}>
              {t("store.featured")}
            </h2>
            <div className="flex min-h-9 items-center gap-4">
              {action}
              {controls}
            </div>
          </div>
        )}
      >
        {cards}
      </Rail>
    </section>
  ) : (
    <>
      <Rail restoreKey={key}>{cards}</Rail>
      <AppRows list={rows} scroll />
    </>
  );
}

export function AppRows({
  list,
  scroll = false,
  stack = false,
}: {
  list: readonly App[];
  scroll?: boolean;
  stack?: boolean;
}) {
  const rows = list.map((app) => <AppRow key={app.id} app={app} />);
  if (!rows.length) return null;
  return scroll ? (
    <Rail compact>{rows}</Rail>
  ) : (
    <div data-app-rows="" className={stack ? "grid gap-y-1" : rowGrid}>
      {rows}
    </div>
  );
}

export const promoGrid = "grid gap-4 md:grid-cols-2";
