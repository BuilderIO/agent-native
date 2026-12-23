// Five opaque cards share one footprint. Only the gold one is visible until they separate.
import assert from "node:assert/strict";
const layers = [
  ["Gold", [255, 205, 50]],
  ["Coral", [252, 78, 65]],
  ["Pink", [230, 55, 166]],
  ["Violet", [120, 60, 240]],
  ["Teal", [18, 202, 171]],
];
const fill = ([red, green, blue]) => [
  {
    type: "solid",
    color: { r: red / 255, g: green / 255, b: blue / 255, a: 1 },
    opacity: 1,
    visible: true,
    blend: "normal",
  },
];
const corners = (radius) => ({ radii: Array(4).fill(radius), smoothing: 0 });
export function design() {
  const nodes = {
    1: {
      id: 1,
      type: "page",
      name: "Page 1",
      children: [2],
      width: 0,
      height: 0,
    },
    2: {
      id: 2,
      type: "frame",
      name: "Prism",
      parent: 1,
      children: [],
      width: 400,
      height: 440,
      fills: fill([23, 30, 57]),
      corners: corners(34),
      clip: true,
    },
  };
  for (const [name, rgb] of layers.toReversed()) {
    const id = 3 + nodes[2].children.length;
    nodes[2].children.push(id);
    nodes[id] = {
      id,
      name,
      type: "rectangle",
      parent: 2,
      blend: "normal",
      width: 264,
      height: 128,
      transform: [1, 0, 0, 1, 68, 156],
      corners: corners(24),
      fills: fill(rgb),
    };
  }
  return {
    format: "figcraft",
    version: 1,
    imageIndex: [],
    name: "Prism",
    pages: [1],
    nodes,
    next_id: 8,
    styles: [],
    variables: { collections: [], variables: [] },
    current_page: 1,
    document_colors: [],
    comments: [],
  };
}

// Account for color management and the mod's soft shadows. A toolbar change or a tilted
// composite cannot expose four buried colors in order across a continuous part of the design.
export function inspect({ w, h, rgba }) {
  const counts = layers.map(() => 0);
  let consecutive = 0,
    best = 0;
  for (let x = 0; x < w; x++) {
    let band = 0,
      pixels = 0;
    for (let y = 0; y < h * 0.84; y++) {
      const i = (y * w + x) * 4;
      // The dark theme can shade a lower card by up to 36%. Compare the
      // channel ratios as well as brightness to exclude the navy frame.
      const peak = Math.max(rgba[i], rgba[i + 1], rgba[i + 2]);
      const index =
        peak < 120
          ? -1
          : layers.findIndex(([, [r, g, b]]) => {
              const light = peak / Math.max(r, g, b);
              return (
                light >= 0.6 &&
                light <= 1.12 &&
                Math.abs(rgba[i] - r * light) <= 30 &&
                Math.abs(rgba[i + 1] - g * light) <= 30 &&
                Math.abs(rgba[i + 2] - b * light) <= 30
              );
            });
      if (index < 0) {
        pixels = 0;
        continue;
      }
      counts[index]++;
      if (index !== band) {
        pixels = 0;
        continue;
      }
      if (++pixels >= Math.max(3, Math.floor(h * 0.005))) {
        band++;
        pixels = 0;
      }
    }
    consecutive = band === layers.length ? consecutive + 1 : 0;
    best = Math.max(best, consecutive);
  }
  return { counts, columns: best };
}
export function flat(image) {
  const {
    counts: [gold, ...hidden],
  } = inspect(image);
  assert(gold >= image.w * image.h * 0.025);
  assert(hidden.every((n) => n < gold * 0.005));
}
export function separated(image) {
  const { counts, columns } = inspect(image);
  assert(columns >= image.w * 0.06);
  assert(counts.every((n) => n >= image.w * image.h * 0.0015));
  return { columns, counts };
}
export function restored(before, after) {
  flat(after);
  assert.equal(before.w, after.w);
  assert.equal(before.h, after.h);
  // The same complete canvas, including the area where the spread controls appeared.
  assert(before.rgba.equals(after.rgba));
}
