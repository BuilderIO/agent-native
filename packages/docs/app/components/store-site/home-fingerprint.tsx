import { useEffect, useRef } from "react";

import "./home-fingerprint.css";

const WIDTH = 1120;
const HEIGHT = 1072;
const PRESS_MS = 950;
const TURN_MS = 800;
const DWELL_MS = 2400;
const STRIDE = 16;
const REACH = 320;

type Rgb = readonly [number, number, number];

type Impression = {
  image: ImageData;
  ink: Uint8ClampedArray;
  arrival: Uint8ClampedArray;
  segments: Uint16Array;
  c: number;
  s: number;
};

let cached: { key: string; impression: Impression } | undefined;

function makePrint(w: number, h: number, [r, g, b]: Rgb): Impression {
  const image = new ImageData(w, h);
  const ink = new Uint8ClampedArray(w * h);
  const arrival = new Uint8ClampedArray(w * h);
  const segments = new Uint16Array(w * h);
  let ridge = 0;
  let address = 0;
  const random = Math.random;
  const clamp = (n: number) => Math.min(1, Math.max(0, n));
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const field = Float32Array.from({ length: 65536 }, () => random() * 2 - 1);
  const at = (i: number) => field[i & 65535] ?? 0;
  function noise(x: number, y: number) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const u = smooth(x - ix);
    const v = smooth(y - iy);
    const i = ix + iy * 256;
    return (
      (at(i) * (1 - u) + at(i + 1) * u) * (1 - v) +
      (at(i + 256) * (1 - u) + at(i + 257) * u) * v
    );
  }
  const angle = 0.43 + random() * 0.09;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const fold = 105 + random() * 30;

  function deposit(
    x: number,
    y: number,
    dx: number,
    dy: number,
    width: number,
    tone: number,
  ) {
    const radius = Math.sqrt((x / 196) ** 2 + ((y + 6) / 241) ** 2);
    const worn = noise(x / 46, y / 35);
    const falloff = smooth(clamp((1.01 - radius + 0.04 * worn) / 0.23));
    let pressure =
      falloff *
      clamp(
        2.7 * (1 - radius) + 0.21 + 0.32 * worn + 0.1 * noise(x / 7, y / 6),
      );
    if (!pressure) return;
    const crease = Math.abs(
      y - x * 0.2 + 12 * Math.sin(x / 61) - fold + noise(x / 14, y / 14),
    );
    if (crease < 3)
      pressure *= 1 - 0.81 * (1 - crease / 3) * smooth(clamp((46 - x) / 99));
    const strength =
      pressure *
      tone *
      (0.83 +
        0.18 * worn +
        0.2 * noise(x / 14, y / 15) +
        0.15 * noise(x / 2.5, y / 2));
    const travel = 165 * radius + (41 * y) / 244 + 28 * worn;
    const cx = w / 2 + 2 * (c * x - s * y);
    const cy = h / 2 + 2 * (s * x + c * y);
    const dense = width * (0.68 + 0.32 * pressure);
    const count = Math.floor(22 * dense * strength + random());
    const nx = c * dy + s * dx;
    const ny = s * dy - c * dx;
    for (let i = 0; i < count; i++) {
      const dust = random();
      const distance =
        (random() - 0.5) *
        (dust < 0.96 ? dense * 6.4 : 12 + random() ** 5 * 60);
      const offset = distance + random() + random() - 1;
      const px = Math.round(cx + nx * offset + random() * 1.8 - 0.9);
      const py = Math.round(cy + ny * offset + random() * 1.8 - 0.9);
      if (px <= 0 || py <= 0 || px >= w - 1 || py >= h - 1) continue;
      const p = py * w + px;
      if (Math.abs(offset) < 4.4) segments[p] = address;
      ink[p] =
        (ink[p] ?? 0) +
        (24 + random() ** 2 * 176) *
          (0.86 + 0.14 * ny) *
          (0.8 + 0.2 * pressure);
      arrival[p] = travel + random() * 35;
    }
  }

  function ridges(count: number, a: number[], b: number[]) {
    for (let j = 0; j < count; j++) {
      ridge++;
      const t = j / Math.max(1, count - 1);
      const points = a.map(
        (v, k) => v + ((b[k] ?? v) - v) * t + 1.15 * noise(j * 0.64, k * 0.41),
      );
      const start = random() * 0.85 + 0.09;
      const split = random() < 0.36 && j > 0;
      const stop = start + 0.06 + random() * 0.13;
      const phase = random() * 80;
      const span = 62 + ((ridge * 17) % 39);
      const weight = 0.97 + random() * 0.17;
      let length = 0;
      for (let i = 0; i < points.length - 2; i += 6) {
        const [x0 = 0, y0 = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0] =
          points.slice(i, i + 8);
        const curve = (
          u: number,
          p0: number,
          p1: number,
          p2: number,
          p3: number,
        ) => {
          const v = 1 - u;
          return (
            v * v * v * p0 +
            3 * v * v * u * p1 +
            3 * v * u * u * p2 +
            u * u * u * p3
          );
        };
        const steps = Math.ceil(
          2 *
            (Math.hypot(x1 - x0, y1 - y0) +
              Math.hypot(x2 - x1, y2 - y1) +
              Math.hypot(x3 - x2, y3 - y2)),
        );
        let prevX = x0;
        let prevY = y0;
        for (let index = 1; index <= steps; index++) {
          const u = index / steps;
          let x = curve(u, x0, x1, x2, x3);
          let y = curve(u, y0, y1, y2, y3);
          const sx = x - prevX;
          const sy = y - prevY;
          const ds = Math.hypot(sx, sy);
          if (ds < 0.3) continue;
          prevX = x;
          prevY = y;
          length += ds;
          const dx = sx / ds;
          const dy = sy / ds;
          const n = phase + length * 0.028;
          const shift = 0.76 * noise(n, phase) + 0.26 * noise(n * 6, phase);
          x +=
            7 * noise(x / 68, y / 76) +
            1.2 * noise(x / 21, y / 24) +
            dy * shift;
          y +=
            5 * noise(x / 73 + 14, y / 66) +
            1.5 * noise(x / 21 + 12, y / 21) -
            dx * shift;
          const pressure =
            0.91 +
            0.18 * noise(n * 3, phase + 8) +
            0.13 * noise(n * 24, phase + 3);
          const width = weight + 0.22 * noise(n, 1) + 0.14 * noise(n * 10, 3);
          const along = (i + 6 * u) / (points.length - 2);
          const part = (length + phase) / span;
          const within = part % 1;
          const taper = smooth(clamp(Math.min(within, 1 - within) / 0.12));
          address =
            (ridge << 10) | (Math.floor(part) << 6) | Math.round(63 * taper);
          if (split && along > start && along < stop) {
            const d = 3.6 * smooth(clamp((along - start) * 35));
            deposit(
              x + dy * d,
              y - dx * d,
              dx,
              dy,
              width * 0.59,
              pressure * 0.9,
            );
          }
          if (!split && j > 0 && along > start && along < start + 0.013)
            continue;
          deposit(x, y, dx, dy, width, pressure);
        }
      }
    }
  }

  const spine = [10, -44, -1, -30, -4, -1, -3, 10, 0, 81, 62, 143, 141, 200];
  ridges(1, spine, spine);
  ridges(
    18,
    [
      119, 192, 57, 143, -15, 79, -10, 5, -11, -32, 7, -66, 14, -53, 24, -36, 3,
      -17, 4, 19, 5, 80, 63, 136, 140, 179,
    ],
    [
      17, 250, -34, 174, -119, 113, -115, 9, -112, -72, -79, -164, 3, -168, 82,
      -172, 118, -118, 128, -52, 140, 27, 178, 42, 229, 61,
    ],
  );
  ridges(
    13,
    [
      -234, 81, -177, 74, -126, 54, -123, 1, -119, -80, -80, -172, 2, -175, 82,
      -181, 125, -122, 135, -54, 144, 7, 169, 32, 231, 55,
    ],
    [
      -234, -41, -218, -45, -214, -62, -208, -98, -198, -166, -112, -267, -11,
      -264, 121, -260, 207, -165, 215, -79, 218, -51, 226, -45, 243, -43,
    ],
  );
  ridges(
    14,
    [
      -217, 86, -169, 81, -146, 67, -122, 38, -112, 25, -118, 76, -71, 143, -46,
      178, -12, 209, 8, 251,
    ],
    [
      -215, 229, -183, 227, -178, 197, -158, 174, -145, 157, -121, 189, -102,
      209, -79, 233, -72, 257, -44, 299,
    ],
  );
  const { data } = image;
  for (let i = 0; i < ink.length; i++) {
    data[i * 4] = r;
    data[i * 4 + 1] = g;
    data[i * 4 + 2] = b;
    data[i * 4 + 3] = ink[i] ?? 0;
  }
  return { image, ink, arrival, segments, c, s };
}

function impressionFor(color: Rgb): Impression {
  const key = color.join(",");
  if (cached?.key !== key)
    cached = { key, impression: makePrint(WIDTH, HEIGHT, color) };
  return cached.impression;
}

const POSES = [
  [0, 0, 0, 0, 0, 0, 0, 0],
  [-0.51, 13, 7, -9, -10, 11, 8, -9],
  [0.23, 18, -13, 7, 9, -8, 13, 7],
  [-0.28, -17, -9, 4, 5, 8, -9, 12],
  [0.52, -9, 6, -6, -9, -10, 6, -11],
] as const;

function makeMorph(
  ctx: CanvasRenderingContext2D,
  { ink, c, s, segments }: Impression,
  output: ImageData,
) {
  const { width: w, height: h, data } = output;
  const moved = new Uint16Array(w * h);
  const cols = w / STRIDE + 1;
  const rows = h / STRIDE + 1;
  const meshes = POSES.map(
    ([twist, bend, lift, root, crown, left, right, base]) => {
      const positions = new Float32Array(cols * rows * 2);
      for (let j = 0, k = 0; j < rows; j++)
        for (let i = 0; i < cols; i++) {
          const u = (i * STRIDE - w / 2) / 2;
          const v = (j * STRIDE - h / 2) / 2;
          const x = u * c + v * s;
          const y = v * c - u * s;
          const core = Math.exp(-((x / 92) ** 2 + ((y + 29) / 105) ** 2));
          const delta = Math.exp(
            -(((x + 90) / 73) ** 2 + ((y - 39) / 57) ** 2),
          );
          const roll = Math.exp(-((x / 90) ** 2 + ((y - 94) / 74) ** 2));
          const a = twist * core;
          const west = Math.exp(
            -(((x + 133) / 65) ** 2 + ((y + 55) / 87) ** 2),
          );
          const east = Math.exp(-(((x - 145) / 68) ** 2 + ((y + 7) / 83) ** 2));
          const tip = Math.exp(-(((x + 8) / 106) ** 2 + ((y + 167) / 68) ** 2));
          const heel = Math.exp(
            -(((x + 15) / 107) ** 2 + ((y - 158) / 66) ** 2),
          );
          const dx =
            (Math.cos(a) - 1) * x -
            Math.sin(a) * (y + 29) +
            bend * (core - 0.7 * roll) +
            left * west +
            right * east +
            tip * right * 0.59 -
            heel * left * 0.64;
          const dy =
            Math.sin(a) * x +
            (Math.cos(a) - 1) * (y + 29) +
            lift * core +
            root * delta +
            tip * crown +
            heel * base -
            0.47 * (west * right + east * left);
          positions[k++] = i * STRIDE + 2 * (dx * c - dy * s);
          positions[k++] = j * STRIDE + 2 * (dx * s + dy * c);
        }
      return positions;
    },
  );
  const rest = meshes.at(0) ?? new Float32Array(cols * rows * 2);
  const current = rest.slice();
  const from = current.slice();
  const pick = (k: number) => current[k] ?? 0;
  const sample = (j: number) => ink[j] ?? 0;
  let active = 0;
  return (variant: number, t: number) => {
    if (active !== variant) {
      from.set(current);
      active = variant;
    }
    const to = meshes.at(variant % meshes.length) ?? rest;
    for (let k = 0; k < current.length; k++) {
      const start = from[k] ?? 0;
      current[k] = start + ((to[k] ?? start) - start) * t;
    }
    for (let y = STRIDE; y < h - STRIDE; y++) {
      const v = (y % STRIDE) / STRIDE;
      let k = (Math.floor(y / STRIDE) * cols + 1) * 2;
      for (let x = STRIDE; x < w - STRIDE; x += STRIDE, k += 2) {
        const b = k + cols * 2;
        let sx = pick(k) * (1 - v) + pick(b) * v;
        let sy = pick(k + 1) * (1 - v) + pick(b + 1) * v;
        const dx = (pick(k + 2) * (1 - v) + pick(b + 2) * v - sx) / STRIDE;
        const dy = (pick(k + 3) * (1 - v) + pick(b + 3) * v - sy) / STRIDE;
        let p = (y * w + x) * 4 + 3;
        for (let i = 0; i < STRIDE; i++, p += 4, sx += dx, sy += dy) {
          const ix = Math.trunc(sx);
          const iy = Math.trunc(sy);
          const j = iy * w + ix;
          const fx = sx - ix;
          const fy = sy - iy;
          data[p] =
            (sample(j) * (1 - fx) + sample(j + 1) * fx) * (1 - fy) +
            (sample(j + w) * (1 - fx) + sample(j + w + 1) * fx) * fy;
          moved[p >> 2] =
            segments[j + (fx >= 0.5 ? 1 : 0) + (fy >= 0.5 ? w : 0)] ?? 0;
        }
      }
    }
    ctx.putImageData(output, 0, 0);
    return moved;
  };
}

function ridgeSelection(
  pixels: Uint8ClampedArray,
  segments: Uint16Array,
  w: number,
  h: number,
  x: number,
  y: number,
) {
  const nearest = new Map<number, { ridge: number; id: number; d: number }>();
  const x0 = Math.max(0, Math.floor(x) - 44);
  const x1 = Math.min(w, Math.ceil(x) + 44);
  const y0 = Math.max(0, Math.floor(y) - 44);
  const y1 = Math.min(h, Math.ceil(y) + 44);
  for (let j = y0; j < y1; j++)
    for (let i = x0; i < x1; i++) {
      const p = j * w + i;
      const tag = segments[p] ?? 0;
      const ridge = tag >> 10;
      if (!tag || (pixels[4 * p + 3] ?? 0) < 92) continue;
      const d = (i - x) ** 2 + (j - y) ** 2;
      const known = nearest.get(ridge);
      if (!known || known.d > d) nearest.set(ridge, { ridge, id: tag >> 6, d });
    }
  const chosen: { ridge: number; id: number }[] = [];
  for (const entry of [...nearest.values()].sort((a, b) => a.d - b.d)) {
    if (chosen.some((other) => Math.abs(other.ridge - entry.ridge) === 1))
      continue;
    chosen.push(entry);
    if (chosen.length === 3) break;
  }
  return chosen.map((entry) => entry.id);
}

function mountRidgeLight(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
  motion: MediaQueryList,
  [r, g, b]: Rgb,
) {
  const ctx = overlay.getContext("2d");
  const { width: w, height: h } = canvas;
  const strength = new Float32Array(1024);
  let pixels: Uint8ClampedArray | undefined;
  let segments: Uint16Array | undefined;
  let patch: ImageData | undefined;
  let left = 0;
  let top = 0;
  let frame = 0;
  let last = 0;
  let release: ReturnType<typeof setTimeout> | undefined;
  let selected: number[] = [];
  let pick = true;
  let visible = false;
  let active = false;
  let gain = 0;
  let x = 0;
  let y = 0;

  function clear() {
    if (patch) ctx?.clearRect(left, top, patch.width, patch.height);
  }
  function draw(dt = 0) {
    clear();
    if (!ctx || !pixels || !segments || !gain) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const cx = (x - rect.left) * (w / rect.width);
    const cy = (y - rect.top) * (h / rect.height);
    if (
      cx + REACH <= 0 ||
      cy + REACH <= 0 ||
      cx - REACH >= w ||
      cy - REACH >= h
    )
      return;
    const width = Math.min(w, 2 * REACH + 1);
    const height = Math.min(h, 2 * REACH + 1);
    if (patch?.width !== width || patch.height !== height) {
      patch = ctx.createImageData(width, height);
      for (let p = 0; p < patch.data.length; p += 4) {
        patch.data[p] = r;
        patch.data[p + 1] = g;
        patch.data[p + 2] = b;
      }
    }
    left = Math.max(0, Math.min(w - width, Math.floor(cx - REACH)));
    top = Math.max(0, Math.min(h - height, Math.floor(cy - REACH)));
    if (active && pick) {
      selected = ridgeSelection(pixels, segments, w, h, cx, cy);
      pick = false;
    }
    let fading = false;
    for (let id = 0; id < strength.length; id++) {
      const target = Number(selected.includes(id));
      const now = strength[id] ?? 0;
      if (now === target) continue;
      const part = motion.matches ? 1 : 1 - Math.exp(-dt / (target ? 48 : 36));
      let next = now + (target - now) * part;
      if (Math.abs(target - next) < 0.01) next = target;
      else fading = true;
      strength[id] = next;
    }
    const out = patch.data;
    let o = 3;
    for (let j = top; j < top + height; j++) {
      let p = j * w + left;
      for (let i = 0; i < width; i++, p++, o += 4) {
        const tag = segments[p] ?? 0;
        out[o] =
          (gain *
            (strength[tag >> 6] ?? 0) *
            (tag & 63) *
            (pixels[4 * p + 3] ?? 0) *
            0.84) /
          63;
      }
    }
    ctx.putImageData(patch, left, top);
    if (fading) queue();
  }
  function queue() {
    if (visible && !frame) frame = requestAnimationFrame(tick);
  }
  function tick(now: number) {
    frame = 0;
    const dt = last ? Math.min(48, now - last) : 16;
    const goal = active ? 1 : 0;
    gain =
      motion.matches || Math.abs(goal - gain) < 0.005
        ? goal
        : goal + (gain - goal) * Math.exp(-dt / (active ? 42 : 32));
    draw(dt);
    last = now;
    if (gain !== goal) queue();
    else last = 0;
  }
  function point(clientX: number, clientY: number) {
    clearTimeout(release);
    x = clientX;
    y = clientY;
    pick = true;
    if (!gain) strength.fill(0);
    active = true;
    queue();
  }
  function leave() {
    active = false;
    queue();
  }
  function resize() {
    clear();
    selected = [];
    strength.fill(0);
    pick = true;
    if (active) queue();
    else gain = 0;
  }

  const size = new ResizeObserver(resize);
  size.observe(host);
  size.observe(canvas);
  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  const aim = (event: PointerEvent) => point(event.clientX, event.clientY);
  host.addEventListener(
    "pointerenter",
    (event) => {
      if (event.pointerType !== "touch") aim(event);
    },
    options,
  );
  host.addEventListener("pointermove", aim, options);
  host.addEventListener("pointerdown", aim, options);
  host.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerType === "touch") release = setTimeout(leave, 200);
    },
    options,
  );
  host.addEventListener(
    "pointerleave",
    (event) => {
      if (event.pointerType !== "touch") leave();
    },
    options,
  );
  host.addEventListener("pointercancel", leave, options);
  window.addEventListener(
    "scroll",
    () => {
      if (!active) return;
      pick = true;
      queue();
    },
    options,
  );

  function sync(onScreen: boolean) {
    visible = onScreen;
    if (visible) {
      if (active || gain) queue();
      return;
    }
    cancelAnimationFrame(frame);
    clearTimeout(release);
    frame = 0;
    last = 0;
    gain = 0;
    active = false;
    clear();
  }
  return {
    refresh(data: Uint8ClampedArray, map: Uint16Array) {
      pixels = data;
      segments = map;
      if (!visible || !gain) return;
      if (active && !selected.length) pick = true;
      draw();
    },
    sync,
    dispose() {
      sync(false);
      events.abort();
      size.disconnect();
    },
  };
}

function inkColor(host: HTMLElement): Rgb {
  const channels = (getComputedStyle(host).color.match(/[\d.]+/g) ?? []).map(
    Number,
  );
  const r = channels.at(0);
  const g = channels.at(1);
  const b = channels.at(2);
  if (r === undefined || g === undefined || b === undefined)
    throw new Error("Fingerprint ink colour is not an rgb() value");
  return [r, g, b];
}

function mountFingerprint(
  host: HTMLElement,
  canvas: HTMLCanvasElement,
  overlay: HTMLCanvasElement,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const color = inkColor(host);
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const light = mountRidgeLight(host, canvas, overlay, motion, color);
  let frame = 0;
  let last = 0;
  let elapsed = 0;
  let visible = false;
  let disposed = false;
  let idle: number | undefined;
  let print: { impression: Impression; inked: ImageData } | undefined;
  let morph: ReturnType<typeof makeMorph> | undefined;
  let variant = 0;
  let progress = 1;
  let dirty = true;
  let turnStart = 0;
  let dwell: ReturnType<typeof setTimeout> | undefined;

  function prepare() {
    if (print || disposed) return;
    const impression = impressionFor(color);
    const { image } = impression;
    print = {
      impression,
      inked: new ImageData(
        new Uint8ClampedArray(image.data),
        image.width,
        image.height,
      ),
    };
    if (motion.matches) {
      elapsed = PRESS_MS;
      ctx?.putImageData(image, 0, 0);
      light.refresh(image.data, impression.segments);
      dirty = false;
    } else press(0);
  }
  const canCycle = () =>
    visible && !document.hidden && !motion.matches && !disposed;
  function restartDwell() {
    clearTimeout(dwell);
    if (!canCycle() || elapsed < PRESS_MS || progress < 1) return;
    dwell = setTimeout(() => {
      if (canCycle()) turn();
    }, DWELL_MS);
  }
  function turn() {
    clearTimeout(dwell);
    cancelAnimationFrame(frame);
    variant++;
    turnStart = performance.now();
    progress = motion.matches ? 1 : 0;
    dirty = true;
    paint();
  }
  function paint() {
    if (!print || elapsed < PRESS_MS || !visible || document.hidden || disposed)
      return;
    if (progress < 1) {
      const t = Math.min(1, (performance.now() - turnStart) / TURN_MS);
      progress = 1 - (1 - t * t) ** 4;
      dirty = true;
      if (t < 1) frame = requestAnimationFrame(paint);
      else restartDwell();
    }
    if (!dirty) return;
    const { impression, inked } = print;
    if (!variant) {
      ctx?.putImageData(impression.image, 0, 0);
      light.refresh(impression.image.data, impression.segments);
    } else if (ctx) {
      morph ??= makeMorph(ctx, impression, inked);
      light.refresh(inked.data, morph(variant, progress));
    }
    dirty = false;
  }
  function press(t: number) {
    if (!print) return;
    const { impression, inked } = print;
    const { ink, arrival } = impression;
    const front = 87 + 235 * (1 - (1 - t) ** 1.5);
    for (let i = 0; i < ink.length; i++) {
      const amount = ink[i] ?? 0;
      if (amount)
        inked.data[4 * i + 3] =
          amount * Math.min(1, (front - (arrival[i] ?? 0)) / 65);
    }
    ctx?.putImageData(inked, 0, 0);
    light.refresh(inked.data, impression.segments);
  }
  function tick(now: number) {
    if (last) elapsed += now - last;
    last = now;
    if (elapsed >= PRESS_MS) {
      paint();
      restartDwell();
      return;
    }
    press(elapsed / PRESS_MS);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    clearTimeout(dwell);
    if (disposed) return;
    light.sync(visible && !document.hidden);
    if (visible) prepare();
    if (motion.matches) {
      elapsed = PRESS_MS;
      if (progress !== 1) {
        progress = 1;
        dirty = true;
      }
    }
    last = 0;
    if (elapsed >= PRESS_MS) {
      if (progress === 1) restartDwell();
      paint();
    } else if (visible && !document.hidden) frame = requestAnimationFrame(tick);
  }

  const events = new AbortController();
  const options = { signal: events.signal, passive: true };
  host.addEventListener("pointermove", restartDwell, options);
  host.addEventListener("pointerdown", restartDwell, options);
  host.addEventListener(
    "click",
    () => {
      if (disposed || !print) return;
      if (elapsed < PRESS_MS) {
        cancelAnimationFrame(frame);
        elapsed = PRESS_MS;
      }
      turn();
    },
    options,
  );
  motion.addEventListener("change", sync, options);
  document.addEventListener("visibilitychange", sync, options);
  const view = new IntersectionObserver((entries) => {
    visible = entries.at(-1)?.isIntersecting ?? visible;
    sync();
  });
  view.observe(host);
  if (motion.matches) prepare();
  else if ("requestIdleCallback" in window) idle = requestIdleCallback(prepare);

  return () => {
    disposed = true;
    light.dispose();
    if (idle !== undefined) cancelIdleCallback(idle);
    clearTimeout(dwell);
    cancelAnimationFrame(frame);
    view.disconnect();
    events.abort();
  };
}

export function Fingerprint({ className }: { className?: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const inkRef = useRef<HTMLCanvasElement>(null);
  const lightRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const ink = inkRef.current;
    const light = lightRef.current;
    if (!host || !ink || !light) return;
    // The ink colour is read once per mount, so remount when the theme
    // changes; otherwise a light→dark switch leaves black ridges on black.
    let color = getComputedStyle(host).color;
    let unmount = mountFingerprint(host, ink, light);
    const recolor = () => {
      const next = getComputedStyle(host).color;
      if (next === color) return;
      color = next;
      unmount();
      unmount = mountFingerprint(host, ink, light);
    };
    const themes = new MutationObserver(recolor);
    themes.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", recolor);
    return () => {
      themes.disconnect();
      scheme.removeEventListener("change", recolor);
      unmount();
    };
  }, []);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={className ? `home-print ${className}` : "home-print"}
    >
      <canvas
        ref={inkRef}
        className="home-print-canvas home-print-ink"
        width={WIDTH}
        height={HEIGHT}
      />
      <canvas
        ref={lightRef}
        className="home-print-canvas"
        width={WIDTH}
        height={HEIGHT}
      />
    </div>
  );
}
