import { appClip, openingWindow } from "../store-app-clips";
import { originalGuide, reviewOriginal, reviewSections } from "./index";
import { pictureFrame } from "./picture-frames";
import type {
  AppGuide,
  GuideSlide,
  GuideWindow,
  Inline,
  StudyClip,
} from "./types";
import { creditParts } from "./works";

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

/** A study can link each picture’s source by app. On its own, a picture keeps only its own. */
const creditsFor = (
  label: string,
  images: readonly { label: string }[],
  credits: Inline[],
) =>
  credits.filter(
    (part) =>
      typeof part === "string" ||
      !images.some(
        (image) => image.label !== label && image.label === part.text,
      ),
  );

/**
 * A comparison has no workflow section. Each picture from the original’s
 * studies goes to the section of the app it shows. `unplaced` holds the ones
 * that belong to none of the page’s apps.
 */
export function studyPictures(
  slug: string,
  apps: readonly Product[],
  original = originalGuide(slug),
) {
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
    const credits: Inline[] =
      study.kind === "images" ? (study.credit ?? []) : [];
    for (const { label, ...picture } of study.images) {
      const id = shows(label, products) ?? fallback;
      if (id)
        placed.set(id, [
          ...(placed.get(id) ?? []),
          { ...picture, credits: creditsFor(label, study.images, credits) },
        ]);
      else unplaced.push({ study: study.id, label, src: picture.src });
    }
  }
  return { placed, unplaced };
}

/** A study often credits the work that the picture already credits itself. */
const repeats = (credits: Inline[], credit: GuideSlide["credit"] = []) => {
  const own = creditParts([credit].flat()).map((part) => JSON.stringify(part));
  return (
    credits.length > 0 &&
    credits.every((part) => own.includes(JSON.stringify(part)))
  );
};

/** An app’s own pictures first, then the ones from the studies it doesn’t have yet. */
export function withStudyPictures(
  slides: readonly GuideSlide[],
  more: readonly GuideSlide[] = [],
): GuideSlide[] {
  return [
    ...slides.map((slide) => {
      const credits = more.find(({ src }) => src === slide.src)?.credits;
      return credits && !repeats(credits, slide.credit)
        ? { credits, ...slide }
        : slide;
    }),
    ...more.filter(({ src }) => !slides.some((slide) => slide.src === src)),
  ];
}

const file = (src: string) => src.split("?")[0] ?? src;

const sameAsset = (a: string | undefined, b: string | undefined) =>
  Boolean(a && b && file(a) === file(b));

/** Reuse an already-localized alt when the review carries the same clip asset. */
function localizedClip(review: AppGuide, clip: StudyClip): StudyClip {
  const matches = (candidate: StudyClip | undefined) =>
    Boolean(
      candidate &&
      (sameAsset(candidate.src, clip.src) ||
        sameAsset(candidate.poster, clip.poster)),
    );
  const slides = review.pairs ? [review.pairs.slides[0]] : review.slides;
  for (const slide of slides) {
    if (matches(slide.clip) && slide.clip) {
      return { ...clip, alt: slide.clip.alt };
    }
    if (sameAsset(slide.src, clip.poster)) {
      return { ...clip, alt: slide.alt };
    }
  }
  if (review.window && sameAsset(review.window.src, clip.poster)) {
    return { ...clip, alt: review.window.alt };
  }
  return clip;
}

export function reviewMedia(
  review: AppGuide,
  original = reviewOriginal(review),
) {
  const used = new Set<string>();
  const remember = (src: string) => used.add(file(src));
  const available = ({ src }: GuideSlide) => {
    if (used.has(file(src))) return false;
    remember(src);
    return true;
  };
  for (const study of reviewSections(review, original)) {
    const images =
      study.kind === "story"
        ? study.blocks.flatMap((block) =>
            "images" in block ? block.images : [],
          )
        : study.images;
    for (const image of images) remember(image.src);
    if (study.kind === "edit") remember(study.original.src);
    else if (study.clip) {
      remember(study.clip.poster);
      remember(study.clip.src);
    }
  }
  if (review.clip) {
    remember(review.clip.poster);
    remember(review.clip.src);
  }
  const candidateClip = appClip(review);
  const clip =
    candidateClip &&
    !used.has(file(candidateClip.poster)) &&
    !used.has(file(candidateClip.src))
      ? localizedClip(review, candidateClip)
      : undefined;
  const app = (review.pairs ? [review.pairs.slides[0]] : review.slides).filter(
    available,
  );
  const originalWindow =
    original.window && !used.has(file(original.window.src))
      ? original.window
      : undefined;
  const other = (
    review.pairs
      ? [review.pairs.slides[1]]
      : [...original.slides].sort(
          (a, b) =>
            Number(b.src === review.originalLead) -
            Number(a.src === review.originalLead),
        )
  ).filter(available);
  const reviewWindow =
    review.window && !used.has(file(review.window.src))
      ? review.window
      : undefined;
  const openingFromWindow = openingWindow({
    id: review.id,
    ...(reviewWindow && { window: reviewWindow }),
    opensWithClip: !!clip,
  });
  const first =
    review.pairs?.windows[0] ??
    (openingFromWindow && clip && sameAsset(openingFromWindow.src, clip.poster)
      ? { ...openingFromWindow, alt: clip.alt }
      : openingFromWindow) ??
    opening(app[0]);
  const second =
    review.pairs?.windows[1] ??
    originalWindow ??
    opening(
      other.find(
        (slide) =>
          !slide.src.endsWith("-by-google.webp") &&
          !slide.src.endsWith("notesui-outlook.webp"),
      ),
    );
  const windows: [Opening | undefined, Opening | undefined] = [first, second];
  const below = app.filter(
    (slide) => file(slide.src) !== file(clip?.poster ?? first?.src ?? ""),
  );
  if (first) remember(clip?.poster ?? first.src);
  if (second) remember(second.src);
  return {
    used,
    windows,
    clip,
    app: below,
    original:
      review.hideOriginalGallery || !below.length
        ? []
        : other.filter((slide) => file(slide.src) !== file(second?.src ?? "")),
  };
}

type Opening = GuideWindow & { clip?: StudyClip | undefined };

function opening(slide: GuideSlide | undefined): Opening | undefined {
  if (!slide) return;
  const { src, alt, clip } = slide;
  const { width = 1600, height = 1000 } = clip ?? pictureFrame(slide);
  return { src, alt, width, height, clip };
}
