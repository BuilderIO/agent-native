import { chatgptAlternatives } from "./alternatives/chatgpt";
import { claudeCodeAlternatives } from "./alternatives/claude-code";
import { conductorAlternatives } from "./alternatives/conductor";
import { excelAlternatives } from "./alternatives/excel";
import { manusAlternatives } from "./alternatives/manus";
import { photoshopAlternatives } from "./alternatives/photoshop";
import { vsCodeAlternatives } from "./alternatives/vs-code";
import { warpAlternatives } from "./alternatives/warp";
import { compositor } from "./apps/compositor";
import { gridcraft } from "./apps/gridcraft";
import { openclaw } from "./apps/openclaw";
import { photocraft } from "./apps/photocraft";
import { chatgpt } from "./originals/chatgpt";
import { claudeCode } from "./originals/claude-code";
import { conductor } from "./originals/conductor";
import { excel } from "./originals/excel";
import { manus } from "./originals/manus";
import { photoshop } from "./originals/photoshop";
import { vsCode } from "./originals/vs-code";
import { warp } from "./originals/warp";
import type {
  AlternativesGuide,
  AppGuide,
  OriginalGuide,
  StoryStudy,
  Study,
} from "./types";

// Listed by hand: the sitemap plugin loads this in plain Node, where
// import.meta.glob does not exist.
const originals: OriginalGuide[] = [
  chatgpt,
  claudeCode,
  conductor,
  excel,
  manus,
  photoshop,
  vsCode,
  warp,
];

/** App reviews, in listing order. */
export const reviews: AppGuide[] = [
  photocraft,
  compositor,
  openclaw,
  gridcraft,
];

const alternatives: AlternativesGuide[] = [
  chatgptAlternatives,
  claudeCodeAlternatives,
  conductorAlternatives,
  excelAlternatives,
  manusAlternatives,
  photoshopAlternatives,
  vsCodeAlternatives,
  warpAlternatives,
];

export function alternativesGuide(slug: string | undefined) {
  return alternatives.find((page) => page.slug === slug);
}

export function productText(page: AlternativesGuide, id: string) {
  return id === "original"
    ? page.original
    : new Map(Object.entries(page.apps)).get(id);
}

export function outsideApp(name: string) {
  return alternatives
    .flatMap(({ outside = [] }) => outside)
    .find((app) => app.name === name);
}

export function inPageOrder<T extends { id: string }>(
  slug: string,
  apps: readonly T[],
) {
  const order = Object.keys(alternativesGuide(slug)?.apps ?? {});
  const place = ({ id }: T) => {
    const index = order.indexOf(id);
    return index < 0 ? order.length : index;
  };
  return [...apps].sort((a, b) => place(a) - place(b));
}

export function reviewFor(id: string | undefined) {
  return reviews.find((review) => review.id === id);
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
export function reviewSections(review: AppGuide): (Study | StoryStudy)[] {
  const studies = reviewStudies(review);
  return [
    ...studies.filter(({ kind }) => kind === "images"),
    ...(review.stories ?? []),
    ...studies.filter(({ kind }) => kind === "edit"),
  ];
}

/** The original's studies with the review's own text and two products' images. */
export function reviewStudies(review: AppGuide): Study[] {
  const original = reviewOriginal(review);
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
