import { Easing, interpolate, spring } from "../runtime";
import { FPS } from "./theme";

// Every component in this project is driven from the frame number. Remotion
// renders frames in parallel and out of order, so anything time-based
// (motion/react, CSS keyframes, IntersectionObserver) renders wrong.

export const clamp = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

export function ramp(frame: number, from: number, to: number) {
  return interpolate(frame, [from, to], [0, 1], clamp);
}

export function easeRamp(frame: number, from: number, to: number) {
  return interpolate(frame, [from, to], [0, 1], {
    ...clamp,
    easing: Easing.bezier(0.65, 0, 0.35, 1),
  });
}

// No-bounce UI spring, ~18 frames to settle.
export function enter(frame: number, delay = 0) {
  return spring({
    frame: frame - delay,
    fps: FPS,
    config: { damping: 200, stiffness: 160, mass: 0.9 },
    durationInFrames: 18,
  });
}

export function typed(text: string, frame: number, start: number, cps = 32) {
  const chars = Math.max(0, Math.floor(((frame - start) / FPS) * cps));
  return text.slice(0, chars);
}

export function blink(frame: number) {
  return Math.floor(frame / 15) % 2 === 0 ? 1 : 0;
}
