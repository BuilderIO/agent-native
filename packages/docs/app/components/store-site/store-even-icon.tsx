import type { CSSProperties } from "react";

/**
 * Icon files whose picture doesn't reach the edges, by the share it fills. Most
 * at 0.8 use Apple's icon grid. Measured from each file's opaque pixels.
 */
const fills: [share: number, files: string[]][] = [
  [
    0.8,
    [
      "brands/cursor.png",
      "brands/excel.png",
      "brands/final-cut-pro.png",
      "brands/finder.png",
      "brands/google-chrome.png",
      "brands/onenote.png",
      "brands/outlook.png",
      "brands/powerpoint.png",
      "brands/superhuman.png",
      "brands/todoist.png",
      "brands/vs-code.png",
      "brands/word.png",
      "icons/audacity.png",
      "icons/cursor.png",
      "icons/dbeaver.png",
      "icons/genoffice.png",
      "icons/helio.png",
      "icons/musescore.png",
      "icons/open-webui.png",
      "icons/zed.png",
    ],
  ],
  [0.84, ["icons/appflowy.png"]],
  [0.85, ["icons/readest.png"]],
  [0.86, ["brands/typora.png"]],
  [0.87, ["brands/omnigraffle.png"]],
  [0.88, ["icons/libreoffice.png"]],
  [0.91, ["icons/markmap.png"]],
  [0.92, ["icons/kdenlive.png"]],
  [0.93, ["icons/affine.png", "icons/deckcraft.png"]],
  [
    0.95,
    [
      "icons/app-calendar.png",
      "icons/app-mail.png",
      "icons/clips.png",
      "icons/design.png",
      "icons/openclaw.png",
      "icons/openslide.svg",
      "icons/sculta.png",
    ],
  ],
];
const scales = new Map(
  fills.flatMap(([share, files]) =>
    files.map((file) => ["/store-preview/" + file, 1 / share] as const),
  ),
);

export const appIcon = (app: { icon: string }) =>
  "/store-preview/icons/" + app.icon;
export const brandIcon = (slug: string) =>
  "/store-preview/brands/" + slug + ".png";

/** Keeps black icons visible on the dark theme and white ones on the light theme. */
export const iconEdge =
  "drop-shadow-[0_0_0.5px_rgb(255_255_255/0.5)] light:drop-shadow-[0_0_0.5px_rgb(0_0_0/0.35)]";

/**
 * An app's icon on a guide. All of them look the same size, and each has a
 * hairline around its shape. The rounding is for square pictures.
 */
export function EvenIcon({ src, size }: { src: string; size: number }) {
  const style: CSSProperties = { width: size, height: size };
  const scale = scales.get(src);
  if (scale) style.scale = scale.toFixed(2);
  return (
    <img
      alt=""
      src={src}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      style={style}
      className={"shrink-0 rounded-[22%] object-contain " + iconEdge}
    />
  );
}
