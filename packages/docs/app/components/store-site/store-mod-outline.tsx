// Where a picture shows what the mod adds, in the picture's own pixels.
const outlines: Record<
  string,
  { size: [number, number]; box: [number, number, number, number] } | undefined
> = {
  "mail-split-pane": { size: [1248, 780], box: [349, 6, 890, 768] },
  "mail-unanswered-questions-2": {
    size: [912, 570],
    box: [163, 100, 692, 212],
  },
  "mailcraft-split-inbox": { size: [2240, 1400], box: [178, 235, 322, 71] },
  "mailcraft-split-inbox-detail": {
    size: [2240, 1400],
    box: [178, 235, 322, 71],
  },
};

/** A thin line around the part a mod adds. The parent is `relative`, and the picture itself stays clean. */
export function ModOutline({ src }: { src: string | undefined }) {
  const outline = outlines[src?.match(/\/mods\/([^/.]+)\.webp/)?.[1] ?? "none"];
  if (!outline) return null;
  const [width, height] = outline.size;
  const [x, y, w, h] = outline.box;
  return (
    <span
      aria-hidden="true"
      data-mod-outline
      className="pointer-events-none absolute rounded-md border-[1.5px] border-solid border-[#f15a29]"
      style={{
        left: `${(100 * x) / width}%`,
        top: `${(100 * y) / height}%`,
        width: `${(100 * w) / width}%`,
        height: `${(100 * h) / height}%`,
      }}
    />
  );
}
