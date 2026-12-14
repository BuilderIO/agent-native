import { useT } from "@agent-native/core/client/i18n";
import {
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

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
  caption,
  durations,
  look,
  ratio = "16 / 10",
  children,
}: {
  app: string;
  label: string;
  caption?: (step: number) => string;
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
        {caption && (
          <div className="st-narration">
            <span key={caption(step)}>{caption(step)}</span>
          </div>
        )}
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
