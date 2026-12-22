import {
  createContext,
  useContext,
  type CSSProperties,
  type ReactNode,
} from "react";

type Extrapolate = "clamp" | "extend" | "identity";

type InterpolateOptions = {
  easing?: ((t: number) => number) | undefined;
  extrapolateLeft?: Extrapolate | undefined;
  extrapolateRight?: Extrapolate | undefined;
};

export type FilmConfig = {
  fps: number;
  width: number;
  height: number;
  durationInFrames: number;
};

type FilmClock = FilmConfig & { frame: number };

const Clock = createContext<FilmClock>({
  frame: 0,
  fps: 30,
  width: 1920,
  height: 1080,
  durationInFrames: 1,
});

export const FilmClockProvider = Clock.Provider;

export function useCurrentFrame() {
  return useContext(Clock).frame;
}

export function useVideoConfig(): FilmConfig {
  const { fps, width, height, durationInFrames } = useContext(Clock);
  return { fps, width, height, durationInFrames };
}

export function delayRender(_label?: string) {
  return 0;
}

export function continueRender(_handle: number) {}

export function AbsoluteFill({
  style,
  children,
}: {
  style?: CSSProperties | undefined;
  children?: ReactNode;
}) {
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function segment(input: number, range: readonly number[]) {
  let i = 1;
  for (; i < range.length - 1; i++) {
    if ((range[i] ?? 0) >= input) break;
  }
  return i - 1;
}

export function interpolate(
  input: number,
  inputRange: readonly number[],
  outputRange: readonly number[],
  options: InterpolateOptions = {},
) {
  const easing = options.easing ?? ((t: number) => t);
  const left = options.extrapolateLeft ?? "extend";
  const right = options.extrapolateRight ?? "extend";
  const i = segment(input, inputRange);
  const inMin = inputRange[i] ?? 0;
  const inMax = inputRange[i + 1] ?? inMin;
  const outMin = outputRange[i] ?? 0;
  const outMax = outputRange[i + 1] ?? outMin;
  let x = input;
  if (x < inMin) {
    if (left === "identity") return x;
    if (left === "clamp") x = inMin;
  }
  if (x > inMax) {
    if (right === "identity") return x;
    if (right === "clamp") x = inMax;
  }
  if (outMin === outMax) return outMin;
  const t = inMax === inMin ? 1 : (x - inMin) / (inMax - inMin);
  return easing(t) * (outMax - outMin) + outMin;
}

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const ax = 3 * x1 - 3 * x2 + 1;
  const bx = 3 * x2 - 6 * x1;
  const cx = 3 * x1;
  const ay = 3 * y1 - 3 * y2 + 1;
  const by = 3 * y2 - 6 * y1;
  const cy = 3 * y1;
  const sampleX = (t: number) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t: number) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t: number) => (3 * ax * t + 2 * bx) * t + cx;
  const solve = (x: number) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = sampleX(t) - x;
      if (Math.abs(err) < 1e-7) return t;
      const d = slopeX(t);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 32; i++) {
      const value = sampleX(t);
      if (Math.abs(value - x) < 1e-7) return t;
      if (value < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    if (x1 === y1 && x2 === y2) return x;
    return sampleY(solve(x));
  };
}

export const Easing = { bezier };

type SpringConfig = { damping?: number; stiffness?: number; mass?: number };

function springAt(t: number, config: SpringConfig, from: number, to: number) {
  const damping = config.damping ?? 10;
  const stiffness = config.stiffness ?? 100;
  const mass = config.mass ?? 1;
  const x0 = to - from;
  const omega0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 1) {
    const omega1 = omega0 * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * omega0 * t);
    return (
      to -
      envelope *
        (((zeta * omega0 * x0) / omega1) * Math.sin(omega1 * t) +
          x0 * Math.cos(omega1 * t))
    );
  }
  const envelope = Math.exp(-omega0 * t);
  return to - envelope * (x0 + omega0 * x0 * t);
}

function settleFrames(fps: number, config: SpringConfig) {
  for (let f = 1; f < 10000; f++) {
    if (Math.abs(1 - springAt(f / fps, config, 0, 1)) < 0.005) return f;
  }
  return 10000;
}

export function spring({
  frame,
  fps,
  config = {},
  from = 0,
  to = 1,
  durationInFrames,
}: {
  frame: number;
  fps: number;
  config?: SpringConfig;
  from?: number;
  to?: number;
  durationInFrames?: number;
}) {
  const stretch = durationInFrames
    ? settleFrames(fps, config) / durationInFrames
    : 1;
  return springAt((Math.max(0, frame) * stretch) / fps, config, from, to);
}
