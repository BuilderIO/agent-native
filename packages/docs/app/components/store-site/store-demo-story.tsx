import { useT } from "@agent-native/core/client/i18n";
import {
  IconCheck,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconSearch,
} from "@tabler/icons-react";
import type { CSSProperties, ReactNode } from "react";

import { useDemoSteps, type Vars } from "./store-demo-kit";

import "./store-demo-story.css";

/** Where the camera looks: centre as a percentage of the stage, then zoom. */
export type Look = readonly [
  cx: number,
  cy: number,
  zoom: number,
  narrowZoom?: number,
];

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/** One transform, so every move between two looks eases as a single camera. */
const transformFor = ([cx, cy, z]: Look) => {
  const tx = clamp(50 - cx * z, 100 * (1 - z), 0);
  const ty = clamp(50 - cy * z, 100 * (1 - z), 0);
  return `translate(${tx}%, ${ty}%) scale(${z})`;
};

/** Narrow containers push the camera in further so the action stays legible. */
const NARROW_ZOOM = 1.35;
const narrow = ([cx, cy, z, zn]: Look): Look => [
  cx,
  cy,
  zn ?? (z > 1 ? z * NARROW_ZOOM : z),
];

/**
 * A transparent, 80em wide story stage that scales with its container. The
 * camera glides between looks, and a discreet pause button floats in the corner.
 * Loops restart from a cut. Reduced motion rests on the last step.
 */
export function StoryShell({
  app,
  label,
  durations,
  look,
  ratio = "16 / 10",
  children,
}: {
  app: string;
  label: string;
  durations: readonly number[];
  look: (step: number) => Look;
  ratio?: string;
  children: (state: { step: number; live: boolean }) => ReactNode;
}) {
  const t = useT();
  const { frameRef, step, live, paused, toggle } = useDemoSteps(durations);
  const wide = look(step);
  const tight = narrow(wide);
  const camStyle: Vars = {
    "--cam": transformFor(wide),
    "--cam-narrow": transformFor(tight),
  };
  return (
    <figure className="m-0 w-full min-w-0">
      <div className="st-frame" ref={frameRef}>
        <div
          className="st-stage"
          role="img"
          aria-label={label}
          data-step={step}
          style={{ "--st-ratio": ratio } as Vars}
        >
          <div className="st-cam" style={camStyle}>
            <div className="st-in">{children({ step, live })}</div>
          </div>
        </div>
        <button
          type="button"
          className="st-pause"
          aria-label={
            paused ? t("store.play", { app }) : t("store.pause", { app })
          }
          onClick={toggle}
        >
          {paused ? (
            <IconPlayerPlayFilled size={12} />
          ) : (
            <IconPlayerPauseFilled size={12} />
          )}
        </button>
      </div>
    </figure>
  );
}

/**
 * A real screenshot with overlays placed in the screenshot's own pixels.
 * `space` is the width of the coordinate space overlays use (defaults to the
 * file width), so a 2x file can be annotated in 1x coordinates.
 */
export function Shot({
  src,
  w,
  h,
  space = w,
  mods,
  className,
  style,
  children,
}: {
  src: string;
  w: number;
  h: number;
  space?: number;
  /** Fades in the dark-theme copy of the screenshot (see `.st-theme`). */
  mods?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}) {
  const shotStyle: Vars = {
    aspectRatio: `${w} / ${h}`,
    "--u": `calc(100cqw / ${space})`,
    ...style,
  };
  return (
    <div
      className={`st-shot ${className ?? ""}`}
      style={shotStyle}
      data-mods={!!mods}
    >
      <img
        src={src}
        alt=""
        width={w}
        height={h}
        loading="lazy"
        decoding="async"
      />
      {children}
    </div>
  );
}

/** Position an overlay in screenshot pixels. */
export const placeIn =
  (space: number, h: number) =>
  (x: number, y: number, width: number, height: number): CSSProperties => ({
    left: `${(x / space) * 100}%`,
    top: `${(y / h) * 100}%`,
    width: `${(width / space) * 100}%`,
    height: `${(height / h) * 100}%`,
  });

export type ModCardData = {
  id: string;
  name: string;
  author: string;
  summary: string;
  thumb: ReactNode;
  picked?: boolean;
  /** Replaces the round pick toggle, e.g. an Install button. */
  action?: ReactNode;
};

/** The Mod Store sheet that rises over an app: cards, picks and an optional footer button. */
export function ModDialog({
  on,
  title,
  search,
  tab,
  cards,
  footer,
}: {
  on: boolean;
  title: string;
  search: string;
  tab: string;
  cards: ModCardData[];
  footer?: ReactNode;
}) {
  return (
    <div className="st-modal" data-on={on}>
      <div className="st-dialog">
        <header>
          <b>{title}</b>
          <span className="st-field">
            <IconSearch aria-hidden />
            {search}
          </span>
        </header>
        <div className="st-tabs">
          <span data-on>{tab}</span>
        </div>
        <div className="st-cards">
          {cards.map((c) => (
            <article key={c.id} className="st-card" data-picked={!!c.picked}>
              <div className="st-thumb">{c.thumb}</div>
              <div className="st-card-row">
                <div>
                  <h5>{c.name}</h5>
                  <p>{c.summary}</p>
                  <small>{c.author}</small>
                </div>
                {c.action ?? (
                  <span className="st-add" aria-hidden>
                    <IconCheck />
                  </span>
                )}
              </div>
            </article>
          ))}
        </div>
        {footer ? <footer>{footer}</footer> : null}
      </div>
    </div>
  );
}
