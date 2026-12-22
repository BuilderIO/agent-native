import { acrobatAlternatives } from "./alternatives/acrobat";
import { amplitudeAlternatives } from "./alternatives/amplitude";
import { appleNotesAlternatives } from "./alternatives/apple-notes";
import { arcAlternatives } from "./alternatives/arc";
import { chatgptAlternatives } from "./alternatives/chatgpt";
import { claudeCodeAlternatives } from "./alternatives/claude-code";
import { conductorAlternatives } from "./alternatives/conductor";
import { dropboxAlternatives } from "./alternatives/dropbox";
import { finderAlternatives } from "./alternatives/finder";
import { gmailAlternatives } from "./alternatives/gmail";
import { googleCalendarAlternatives } from "./alternatives/google-calendar";
import { googleChromeAlternatives } from "./alternatives/google-chrome";
import { googleDocsAlternatives } from "./alternatives/google-docs";
import { manusAlternatives } from "./alternatives/manus";
import { notionAlternatives } from "./alternatives/notion";
import { onenoteAlternatives } from "./alternatives/onenote";
import { photoshopAlternatives } from "./alternatives/photoshop";
import { pitchAlternatives } from "./alternatives/pitch";
import { pixelmatorAlternatives } from "./alternatives/pixelmator";
import { powerpointAlternatives } from "./alternatives/powerpoint";
import { todoistAlternatives } from "./alternatives/todoist";
import { vsCodeAlternatives } from "./alternatives/vs-code";
import { warpAlternatives } from "./alternatives/warp";
import { wordAlternatives } from "./alternatives/word";
import { appflowy } from "./apps/appflowy";
import { brave } from "./apps/brave";
import { compositor } from "./apps/compositor";
import { deckcraft } from "./apps/deckcraft";
import { memos } from "./apps/memos";
import { notecraft } from "./apps/notecraft";
import { openclaw } from "./apps/openclaw";
import { openslide } from "./apps/openslide";
import { pdfcraft } from "./apps/pdfcraft";
import { photocraft } from "./apps/photocraft";
import { posthog } from "./apps/posthog";
import { rustyfiles } from "./apps/rustyfiles";
import { superProductivity } from "./apps/super-productivity";
import { syncthing } from "./apps/syncthing";
import { wordcraft } from "./apps/wordcraft";
import { zen } from "./apps/zen";
import { acrobat } from "./originals/acrobat";
import { amplitude } from "./originals/amplitude";
import { appleNotes } from "./originals/apple-notes";
import { arc } from "./originals/arc";
import { chatgpt } from "./originals/chatgpt";
import { claudeCode } from "./originals/claude-code";
import { conductor } from "./originals/conductor";
import { dropbox } from "./originals/dropbox";
import { finder } from "./originals/finder";
import { gmail } from "./originals/gmail";
import { googleCalendar } from "./originals/google-calendar";
import { googleChrome } from "./originals/google-chrome";
import { googleDocs } from "./originals/google-docs";
import { manus } from "./originals/manus";
import { notion } from "./originals/notion";
import { onenote } from "./originals/onenote";
import { photoshop } from "./originals/photoshop";
import { pitch } from "./originals/pitch";
import { pixelmator } from "./originals/pixelmator";
import { powerpoint } from "./originals/powerpoint";
import { todoist } from "./originals/todoist";
import { vsCode } from "./originals/vs-code";
import { warp } from "./originals/warp";
import { word } from "./originals/word";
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
  acrobat,
  amplitude,
  appleNotes,
  arc,
  chatgpt,
  claudeCode,
  conductor,
  dropbox,
  finder,
  gmail,
  googleCalendar,
  googleChrome,
  googleDocs,
  manus,
  notion,
  onenote,
  photoshop,
  pitch,
  pixelmator,
  powerpoint,
  todoist,
  vsCode,
  warp,
  word,
];

/** App reviews, in listing order. */
export const reviews: AppGuide[] = [
  photocraft,
  compositor,
  openclaw,
  appflowy,
  memos,
  notecraft,
  superProductivity,
  brave,
  rustyfiles,
  syncthing,
  zen,
  deckcraft,
  openslide,
  pdfcraft,
  posthog,
  wordcraft,
];

const alternatives: AlternativesGuide[] = [
  acrobatAlternatives,
  amplitudeAlternatives,
  appleNotesAlternatives,
  arcAlternatives,
  chatgptAlternatives,
  claudeCodeAlternatives,
  conductorAlternatives,
  dropboxAlternatives,
  finderAlternatives,
  gmailAlternatives,
  googleCalendarAlternatives,
  googleChromeAlternatives,
  googleDocsAlternatives,
  manusAlternatives,
  notionAlternatives,
  onenoteAlternatives,
  photoshopAlternatives,
  pitchAlternatives,
  pixelmatorAlternatives,
  powerpointAlternatives,
  todoistAlternatives,
  vsCodeAlternatives,
  warpAlternatives,
  wordAlternatives,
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
