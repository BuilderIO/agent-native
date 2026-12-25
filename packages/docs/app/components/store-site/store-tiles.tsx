import "./store-posters.css";
import { useT } from "@agent-native/core/client/i18n";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Link, useLocation } from "react-router";

import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import { appClip } from "./store-app-clips";
import { type App, appScreenshots, homeCatalog } from "./store-content";
import { iconEdge } from "./store-even-icon";
import { listingText } from "./store-listing-copy";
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

const heroSizes = "(min-width: 1280px) 730px, (min-width: 480px) 58vw, 90vw";
const cardSizes = "(min-width: 1280px) 590px, (min-width: 768px) 46vw, 90vw";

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
  name,
  summary,
  image,
  icon,
  textIcon,
  imageAlt = "",
  video,
  dimensions,
  srcSet,
  eager = false,
  hero = false,
  badge,
  badgeEnd = false,
  note,
  action,
}: {
  to: string;
  name: string;
  summary: string;
  image?: string | undefined;
  /** Shown at its own size on a neutral background when there is no picture. */
  icon?: ReactNode;
  /** App icon in the text region, bottom-left beside title and summary. */
  textIcon?: ReactNode;
  imageAlt?: string | undefined;
  video?: StoreClip | undefined;
  dimensions?: { width: number; height: number };
  srcSet?: string | undefined;
  eager?: boolean;
  hero?: boolean;
  badge?: ReactNode;
  badgeEnd?: boolean;
  /** A line about the picture, such as its credit. */
  note?: { text: string; href?: string } | undefined;
  action: string;
}) {
  // A playback button or a credit's link can't sit inside a link, so a card
  // with either is covered by its title's link instead.
  const covered = video || note?.href;
  const title = covered ? (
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
  const clip = video && image && (
    <StoreVideo
      clip={video}
      poster={image}
      alt=""
      tile
      hero={eager}
      zoom={false}
      srcSet={srcSet}
      sizes={srcSet && (hero ? heroSizes : cardSizes)}
    />
  );
  const still = !video && image && (
    <StoreScreenshot
      hero={eager}
      fetchPriority={hero && eager ? "high" : undefined}
      srcSet={srcSet}
      sizes={srcSet && (hero ? heroSizes : cardSizes)}
      src={image}
      width={dimensions?.width}
      height={dimensions?.height}
      alt={imageAlt}
      className="block h-auto w-full rounded-[inherit]"
    />
  );
  const plain = !video && !image && icon && (
    <div className="flex aspect-[16/10] items-center justify-center rounded-[inherit] bg-[color-mix(in_srgb,currentColor_6%,transparent)]">
      {icon}
    </div>
  );
  const headingBlock = (
    <>
      <h3
        className={`m-0 font-bold leading-[1.1] tracking-[-0.035em] [overflow-wrap:anywhere] [&:lang(ja)]:[word-break:auto-phrase] ${hero ? "text-[clamp(20px,3.4cqw,40px)]" : "text-[clamp(20px,4.6cqw,28px)]"}`}
      >
        {title}
      </h3>
      <p className="m-0 text-pretty text-base leading-snug text-[var(--b-text-secondary)] [&:lang(ja)]:[word-break:auto-phrase] [&:lang(ja)]:[overflow-wrap:anywhere]">
        {summary}
      </p>
      {note && (
        <p className="m-0 text-sm leading-snug text-[var(--b-text-secondary)]">
          {note.href ? (
            <a
              href={note.href}
              className="relative z-20 text-inherit underline underline-offset-4"
            >
              {note.text}
            </a>
          ) : (
            note.text
          )}
        </p>
      )}
    </>
  );
  // Pictures keep their own shape, with no color around them.
  const content = (
    <div className={hero ? "store-hero" : "flex h-full flex-col"}>
      <div
        className={`relative shrink-0 ${hero ? "store-hero-picture" : "rounded-t-2xl"} ${video ? "pointer-events-none" : ""}`}
      >
        {plain}
        {clip}
        {still}
        {badge && (
          <div
            className={`absolute -bottom-3 ${badgeEnd ? "end-4" : "start-4"}`}
          >
            {badge}
          </div>
        )}
      </div>
      <div
        className={`store-poster flex flex-1 flex-col items-start gap-2.5 ${hero ? "store-hero-text" : "rounded-b-2xl border-t-0! p-5 pt-6"}`}
      >
        {textIcon ? (
          <div
            className={
              "flex min-w-0 items-end gap-3 self-stretch" +
              (hero ? " store-hero-heading" : "")
            }
          >
            {textIcon}
            <div className="flex min-w-0 flex-1 flex-col items-start gap-2.5">
              {headingBlock}
            </div>
          </div>
        ) : (
          headingBlock
        )}
        <span
          className={`max-w-full rounded-full bg-[color-mix(in_srgb,currentColor_9%,transparent)] px-4 py-1.5 text-sm font-semibold ${hero ? "mt-1" : "mt-auto"}`}
        >
          {action}
        </span>
      </div>
    </div>
  );
  const card =
    "group @container relative h-full rounded-2xl text-inherit no-underline hover:no-underline " +
    (hero ? "grid items-center" : "block");
  return covered ? (
    <div className={card}>{content}</div>
  ) : (
    <Link data-an-prefetch="viewport" to={to} className={card}>
      {content}
    </Link>
  );
}
export function PromoTile({
  app,
  eager,
  hero,
}: {
  app: App;
  eager?: boolean;
  hero?: boolean;
}) {
  const t = useT();
  const path = useStorePath();
  const shot = appScreenshots(app).at(0);
  const clip = appClip(app);
  return (
    <FeatureCard
      to={path("/apps/store/" + app.id)}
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
      hero={hero}
      textIcon={clip || shot ? <AppIcon app={app} size={52} /> : undefined}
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
  const { picks, rows } = useFeaturedShelf();
  const t = useT();
  const id = useId();
  const cards = picks.map((app, index) => (
    <PromoTile
      key={app.id}
      app={app}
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
