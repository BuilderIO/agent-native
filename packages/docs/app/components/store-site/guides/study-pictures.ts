import { originalGuide } from "./index";
import type { GuideSlide, Inline } from "./types";

type Product = { id: string; name: string };

/** The app a label starts with, like “Zed” or “FreeCAD, overlap check”. */
const shows = (label: string, products: readonly Product[]) =>
  products
    .filter(
      ({ name }) =>
        label.startsWith(name) && /^([, ]|$)/.test(label.slice(name.length)),
    )
    .sort((a, b) => b.name.length - a.name.length)
    .at(0)?.id;

/**
 * A comparison has no workflow section. Each picture from the original’s
 * studies goes to the section of the app it shows. `unplaced` holds the ones
 * that belong to none of the page’s apps.
 */
export function studyPictures(slug: string, apps: readonly Product[]) {
  const original = originalGuide(slug);
  const products = [
    ...apps,
    ...(original ? [{ id: "original", name: original.name }] : []),
  ];
  const placed = new Map<string, GuideSlide[]>();
  const unplaced: { study: string; label: string; src: string }[] = [];
  for (const study of original?.studies ?? []) {
    if (study.kind === "edit")
      unplaced.push({
        study: study.id,
        label: "Original", // i18n-ignore: Only for our own checks.
        src: study.original.src,
      });
    // Without a name in any label, the study’s id starts with the app’s.
    const fallback = study.images.some(({ label }) => shows(label, products))
      ? undefined
      : products.find(({ id }) => study.id.startsWith(id + "-"))?.id;
    const credits: Inline[] = study.kind === "images" ? study.credit : [];
    for (const { label, ...picture } of study.images) {
      const id = shows(label, products) ?? fallback;
      if (id)
        placed.set(id, [...(placed.get(id) ?? []), { ...picture, credits }]);
      else unplaced.push({ study: study.id, label, src: picture.src });
    }
  }
  return { placed, unplaced };
}

/** An app’s own pictures first, then the ones from the studies it doesn’t have yet. */
export function withStudyPictures(
  slides: readonly GuideSlide[],
  more: readonly GuideSlide[] = [],
): GuideSlide[] {
  return [
    ...slides.map((slide) => {
      const credits = more.find(({ src }) => src === slide.src)?.credits;
      return credits ? { credits, ...slide } : slide;
    }),
    ...more.filter(({ src }) => !slides.some((slide) => slide.src === src)),
  ];
}
