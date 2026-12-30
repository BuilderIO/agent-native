import { groups } from "./groups";
import type {
  AlternativesGuide,
  AppGuide,
  OriginalGuide,
  OutsideChoice,
  StoryStudy,
  Study,
} from "./types";

const originals = groups.flatMap((group) => group.originals);

/** App reviews, in listing order. */
export const reviews = groups.flatMap((group) => group.reviews);

const alternatives = groups.flatMap((group) => group.alternatives);

export function alternativesGuide(slug: string | undefined) {
  return alternatives.find((page) => page.slug === slug);
}

export function productText(page: AlternativesGuide, id: string) {
  return id === "original"
    ? page.original
    : new Map(Object.entries(page.apps)).get(id);
}

/** An app that isn't in the Store, from the guide or the review that adds it. */
export function outsideApp(name: string) {
  return [...alternatives, ...reviews]
    .flatMap(({ outside = [] }) => outside)
    .find((app) => app.name === name);
}

// Both only appear in the English editorial edition.
export const choiceDetails = ({
  name,
  compared,
  free,
  tested,
}: OutsideChoice) =>
  [
    compared,
    free,
    tested === false &&
      `Details about ${name} come from published sources only.`,
  ]
    .filter(Boolean)
    .join(" ");

export const choiceSource = (
  { source, checked }: OutsideChoice,
  checkedLabel?: (date: string) => string,
) =>
  [
    source?.[0],
    checked && (checkedLabel ? checkedLabel(checked) : `checked ${checked}`),
  ]
    .filter(Boolean)
    .join(", ");

/** App ids by guide, for the pages whose scores change the guide’s own order. */
export type PageOrders = Partial<Record<string, readonly string[]>>;

/** The apps a guide covers without grading them. */
export const ungradedApps = (slug: string | undefined) =>
  (alternativesGuide(slug)?.outside ?? []).filter(({ ungraded }) => ungraded);

export function inPageOrder<T extends { id: string }>(
  slug: string,
  apps: readonly T[],
  orders: PageOrders,
) {
  const order =
    orders[slug] ?? Object.keys(alternativesGuide(slug)?.apps ?? {});
  const last = new Set(ungradedApps(slug).map(({ id }) => id));
  const place = ({ id }: T) => {
    if (last.has(id)) return order.length + 1;
    const index = order.indexOf(id);
    return index < 0 ? order.length : index;
  };
  return [...apps].sort((a, b) => place(a) - place(b));
}

export function reviewFor(id: string | undefined) {
  return reviews.find((review) => review.id === id);
}

/** A review without a window has no picture we may show, from the Store either. */
export function withoutPictures(id: string) {
  const review = reviewFor(id);
  return review !== undefined && !review.window;
}

export function originalGuide(slug: string | undefined) {
  return originals.find((original) => original.slug === slug);
}

/** The original an app review leads with. */
export function reviewOriginal(review: AppGuide): OriginalGuide {
  const original = originalGuide(review.original);
  if (!original) throw new Error("Unknown original: " + review.original);
  return original;
}

/** Image comparisons, this review's own stories, then the edited file. */
export function reviewSections(
  review: AppGuide,
  original = reviewOriginal(review),
): (Study | StoryStudy)[] {
  const studies = reviewStudies(review, original);
  return [
    ...studies.filter(({ kind }) => kind === "images"),
    ...(review.stories ?? []),
    ...studies.filter(({ kind }) => kind === "edit"),
  ];
}

/** The original's studies with the review's own text and two products' images. */
export function reviewStudies(
  review: AppGuide,
  original = reviewOriginal(review),
): Study[] {
  const names = [original.name, review.name];
  return original.studies
    .filter((study) => study.id in review.studies)
    .map((study) => {
      const images = study.images.filter(({ label }) => names.includes(label));
      const text = review.studies[study.id];
      if (study.kind === "images") return { ...study, images, ...text };
      // A follow-up belongs to the page that wrote it, so it is never inherited.
      const own = { ...study, images };
      delete own.more;
      return { ...own, ...text };
    });
}
