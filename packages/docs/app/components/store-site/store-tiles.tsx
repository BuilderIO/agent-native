import "./store-posters.css";
import { useT } from "@agent-native/core/client/i18n";
import { useId, type ComponentProps, type ReactNode } from "react";
import { Link, useLocation } from "react-router";

import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import { buttonClassName } from "../website-redesign/ds/button";
import { appClip } from "./store-app-clips";
import { type App, appScreenshots } from "./store-content";
import { iconEdge } from "./store-even-icon";
import { stripHighlights } from "./store-highlights";
import { listingText } from "./store-listing-copy";
import { pictureCopies } from "./store-picture-copies";
import { ListingZoom } from "./store-picture-dialog";
import { Rail } from "./store-rail";
import { useFeaturedShelf } from "./store-shelf";
import { useStorePath } from "./store-site-flag";
import { pictureSizes, StoreVideo } from "./store-video";

const asset = "/store-preview/icons/";
export const storeTitle =
  "m-0 text-[length:var(--b-t-heading-4)] font-medium leading-tight tracking-[-0.025em]";
/** What a card or row opens. The whole card is the link, so this is a label. */
function CardAction({ children }: { children: ReactNode }) {
  return (
    <span
      data-card-action=""
      className={buttonClassName({
        variant: "secondary",
        compact: true,
        className: "shrink-0 group-hover:bg-[var(--b-action-secondary-hover)]",
      })}
    >
      {children}
    </span>
  );
}

export function StoreScreenshot({
  hero,
  sizes = pictureSizes,
  decoding = "async",
  ...props
}: Omit<ComponentProps<"img">, "loading" | "srcSet"> & {
  alt: string;
  hero: boolean;
}) {
  const { src, width } = props;
  const srcSet = pictureCopies(src, width ? Number(width) : undefined);
  return (
    <img
      {...props}
      srcSet={srcSet}
      sizes={srcSet && sizes}
      loading={hero ? "eager" : "lazy"}
      decoding={decoding}
    />
  );
}

/** Width over height of the tallest picture on a card, the shape of most captures. */
const frameRatio = 1.6;
const heroSizes = "(min-width: 1280px) 730px, (min-width: 480px) 58vw, 90vw";
export const cardSizes =
  "(min-width: 1280px) 590px, (min-width: 768px) 46vw, 90vw";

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

function ListingDetails({
  icon,
  name,
  summary,
  action,
  heading = false,
}: {
  icon: ReactNode;
  name: ReactNode;
  summary?: ReactNode;
  action: string;
  heading?: boolean;
}) {
  const Title = heading ? "h3" : "span";
  return (
    <div
      data-listing-details=""
      className="flex min-w-0 items-center gap-3 py-2.5 text-[var(--b-text-primary)]"
    >
      {icon}
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere] [&:lang(ja)]:[word-break:auto-phrase]">
        <Title className="m-0 block text-[15px] leading-normal font-semibold tracking-[-0.01em]">
          {name}
        </Title>
        <span className="block text-sm leading-snug text-[var(--b-text-secondary)]">
          {summary}
        </span>
      </div>
      <CardAction>{action}</CardAction>
    </div>
  );
}

/**
 * The compact listing for apps, mods, guides and reviews: an icon, the name
 * over a short description, and what a click does.
 */
export function StoreRow({
  to,
  id,
  icon,
  name,
  summary,
  action,
}: {
  to: string;
  id?: string;
  icon: ReactNode;
  name: string;
  summary?: ReactNode;
  action: string;
}) {
  return (
    <Link
      data-an-prefetch="viewport"
      data-store-row=""
      id={id}
      to={to}
      className="group block min-w-0 scroll-mt-36 rounded-xl text-[var(--b-text-primary)] no-underline transition-colors hover:bg-[var(--b-bg-raised)] hover:no-underline data-[highlighted=true]:bg-[var(--b-bg-raised)] data-[highlighted=true]:outline-2 data-[highlighted=true]:-outline-offset-2 data-[highlighted=true]:outline-[var(--b-text-primary)] data-[highlighted=true]:outline-solid"
    >
      <ListingDetails
        icon={icon}
        name={name}
        summary={summary}
        action={action}
      />
    </Link>
  );
}

export function FeatureCard({
  to,
  name,
  summary,
  image,
  icon,
  imageAlt = "",
  video,
  dimensions,
  eager = false,
  hero = false,
  compact = false,
  note,
  grade,
  action,
}: {
  to: string;
  name: string;
  summary: string;
  /** Without one, the card is its text area alone. */
  image?: string | undefined;
  /** Beside the name and the summary. */
  icon?: ReactNode;
  imageAlt?: string | undefined;
  video?: StoreClip | undefined;
  dimensions?: { width: number; height: number };
  eager?: boolean;
  hero?: boolean;
  compact?: boolean;
  /** A line about the picture, such as its credit. */
  note?: { text: string; href?: string } | undefined;
  /** Across from the name. */
  grade?: ReactNode;
  action: string;
}) {
  // A playback button or a credit's link can't sit inside a link, so a card
  // with either is covered by its title's link instead.
  const covered = image || note?.href;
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
  const shape = video ?? dimensions;
  const ratio = shape ? shape.width / shape.height : frameRatio;
  const tall = ratio < frameRatio;
  const clip = video && image && (
    <div
      className="mx-auto w-full self-center rounded-[inherit] max-sm:max-w-full!"
      style={tall ? { maxWidth: `${(ratio / frameRatio) * 100}%` } : undefined}
    >
      <StoreVideo
        clip={video}
        poster={image}
        alt=""
        tile
        hero={eager}
        zoom={false}
        sizes={compact ? "160px" : hero ? heroSizes : cardSizes}
      />
    </div>
  );
  const still = !video && image && (
    <StoreScreenshot
      hero={eager}
      fetchPriority={hero && eager ? "high" : undefined}
      sizes={compact ? "160px" : hero ? heroSizes : cardSizes}
      src={image}
      width={dimensions?.width}
      height={dimensions?.height}
      alt={imageAlt}
      className={`absolute inset-0 size-full rounded-[inherit] ${tall ? "object-cover object-top" : "object-contain object-top"}`}
    />
  );
  const attribution = note && (
    <span className="block text-sm leading-snug text-[var(--b-text-secondary)]">
      {note.href ? (
        <a
          href={note.href}
          target="_blank"
          rel="noreferrer"
          className="relative z-20 text-inherit underline underline-offset-4"
        >
          {note.text}
        </a>
      ) : (
        note.text
      )}
    </span>
  );
  const headingBlock = (
    <>
      <div className="flex items-baseline justify-between gap-3 self-stretch">
        <h3
          className={`m-0 min-w-0 font-bold leading-[1.1] tracking-[-0.035em] [overflow-wrap:anywhere] [&:lang(ja)]:[word-break:auto-phrase] ${hero ? "text-[clamp(20px,3.4cqw,40px)]" : "text-[clamp(18px,3.6cqw,22px)]"}`}
        >
          {title}
        </h3>
        {grade}
      </div>
      <p className="m-0 text-pretty text-base leading-snug text-[var(--b-text-secondary)] [&:lang(ja)]:[word-break:auto-phrase] [&:lang(ja)]:[overflow-wrap:anywhere]">
        {stripHighlights(summary)}
      </p>
      {attribution}
    </>
  );
  // Videos fit the frame so toolbars stay visible. Tall stills lose their bottom
  // edge, and wide ones leave a little space below, so pictures, names and
  // text line up across a row. The hero's text is beside its picture, on one surface.
  const content = compact ? (
    <div className="store-review-row flex items-center gap-4 py-5">
      <div className="flex min-w-0 flex-1 items-center gap-4">
        {icon}
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          {headingBlock}
        </div>
      </div>
      {image && (
        <div
          className="relative hidden w-40 shrink-0 overflow-hidden rounded-lg sm:block"
          style={{ aspectRatio: frameRatio }}
        >
          {clip}
          {still}
          <ListingZoom src={image} video={video?.src} alt={imageAlt || name} />
        </div>
      )}
      <CardAction>{action}</CardAction>
    </div>
  ) : (
    <div
      className={
        hero
          ? "store-hero store-poster"
          : "flex h-full flex-col [&>[data-listing-details]]:pb-0"
      }
    >
      {image && (
        <div
          className={`relative grid shrink-0 overflow-hidden ${hero ? "store-hero-picture" : "rounded-xl bg-[var(--b-bg-raised)] ring-1 ring-inset ring-[var(--b-border-subtle)]"} items-start ${video ? "pointer-events-none max-sm:aspect-auto!" : ""}`}
          style={{
            aspectRatio: hero ? Math.max(ratio, frameRatio) : frameRatio,
          }}
        >
          {clip}
          {still}
          <ListingZoom src={image} video={video?.src} alt={imageAlt || name} />
        </div>
      )}
      {hero ? (
        <div className="store-hero-text flex flex-1 flex-col items-start gap-2.5">
          <div className="store-hero-heading flex min-w-0 items-center gap-3 self-stretch">
            {icon}
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
              {headingBlock}
            </div>
          </div>
          <CardAction>{action}</CardAction>
        </div>
      ) : (
        <ListingDetails
          heading
          icon={icon}
          name={title}
          summary={
            <>
              {stripHighlights(summary)}
              {attribution}
            </>
          }
          action={action}
        />
      )}
    </div>
  );
  const card = `group @container relative block h-full rounded-2xl text-inherit no-underline hover:no-underline ${!hero && !compact ? "store-poster" : ""}`;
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
  const image = clip?.poster ?? shot?.src;
  return (
    <FeatureCard
      to={path("/apps/store/" + app.id)}
      name={app.name}
      summary={stripHighlights(listingText(app.id, t).tagline)}
      image={image}
      video={clip}
      dimensions={shot}
      eager={eager}
      hero={hero}
      icon={<AppIcon app={app} size={52} />}
      action={t("store.viewDetails")}
    />
  );
}
export function AppRow({ app }: { app: App }) {
  const t = useT();
  const path = useStorePath();
  return (
    <StoreRow
      to={path("/apps/store/" + app.id)}
      icon={<AppIcon app={app} size={52} />}
      name={app.name}
      summary={stripHighlights(listingText(app.id, t).tagline)}
      action={t("store.viewDetails")}
    />
  );
}

export function Shelf({
  title,
  headingId,
  action,
  className,
  children,
}: {
  title: string;
  headingId?: string;
  action?: ReactNode;
  className?: string | undefined;
  children: ReactNode;
}) {
  const id = useId();
  const heading = headingId ?? id;
  return (
    <section
      className={`flex flex-col gap-4${className ? ` ${className}` : ""}`}
      aria-labelledby={heading}
    >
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

export const rowGrid = "grid gap-x-4 gap-y-1 md:grid-cols-2 xl:grid-cols-3";

export function FeaturedApps({ action }: { action?: ReactNode }) {
  const { key } = useLocation();
  const { picks, rows } = useFeaturedShelf(!action);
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
