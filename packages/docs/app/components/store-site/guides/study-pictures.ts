import { openingWindow } from "../store-app-clips";
import { clipSlide } from "./clips";
import { originalGuide, reviewOriginal, reviewSections } from "./index";
import { pictureFrame } from "./picture-frames";
import type {
  AppGuide,
  GuideImage,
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

/**
 * The pictures of a review, for the app and the original. Each one shows its
 * own close-ups first, then its pictures from the review’s workflows, so a
 * gallery never loses a picture because a workflow uses it too.
 */
export function reviewPictures(review: AppGuide) {
  const original = reviewOriginal(review);
  const products = [
    { id: "app", name: review.name },
    { id: "original", name: original.name },
  ];
  const more = new Map<string, GuideSlide[]>();
  const add = (id: string, slide: GuideSlide) =>
    more.set(id, [...(more.get(id) ?? []), slide]);
  for (const study of reviewSections(review)) {
    const credits = study.kind === "edit" ? undefined : study.credit;
    const images: (GuideImage & { detail?: string })[] =
      study.kind === "story"
        ? study.blocks.flatMap((block) =>
            "images" in block ? block.images : [],
          )
        : study.images;
    for (const { label, detail = "", ...picture } of images) {
      const id = shows(label, products) ?? shows(detail, products);
      if (id) add(id, { ...picture, ...(credits && { credits }) });
    }
    if (study.kind !== "edit" && study.clip) add("app", clipSlide(study.clip));
  }
  // The review’s own clip plays right under the gallery already.
  const under = review.clip?.poster;
  return {
    app: withStudyPictures(
      review.pairs ? [review.pairs.slides[0]] : review.slides,
      more.get("app")?.filter(({ src }) => src !== under),
    ),
    original: review.hideOriginalGallery
      ? []
      : withStudyPictures(
          review.pairs
            ? [review.pairs.slides[1]]
            : [...original.slides].sort(
                (a, b) =>
                  Number(b.src === review.originalLead) -
                  Number(a.src === review.originalLead),
              ),
          more.get("original"),
        ),
  };
}

type Opening = GuideWindow & { clip?: StudyClip | undefined };

/** The gallery has the slide’s caption and credit. */
function opening(slide: GuideSlide | undefined): Opening | undefined {
  if (!slide) return;
  const { src, alt, clip } = slide;
  const { width = 1600, height = 1000 } = clip ?? pictureFrame(slide);
  return { src, alt, width, height, clip };
}

/**
 * What a review opens with: the app, then the original. A product without a
 * window of its own opens with the first picture the review shows of it. An app
 * without any picture on its review has none here either.
 */
export function reviewWindows(
  review: AppGuide,
): [app: Opening | undefined, original: Opening | undefined] {
  if (review.pairs) return review.pairs.windows;
  const { app, original } = reviewPictures(review);
  return [
    openingWindow({
      ...review,
      opensWithClip: app.length > 0 || review.opensWithClip === true,
    }) ?? opening(app.at(0)),
    review.hideOriginalGallery
      ? undefined
      : (reviewOriginal(review).window ?? opening(original.at(0))),
  ];
}
