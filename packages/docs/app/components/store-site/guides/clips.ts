import type { GuideSlide, StudyClip } from "./types";

// i18n-raw-literal-disable-file: Guide copy is published in English only.

/** A gallery picture that plays. */
export const clipSlide = (clip: StudyClip): GuideSlide => ({
  ...clip,
  src: clip.poster,
  clip,
});

export const wordcraftReport: StudyClip = {
  src: "/store-preview/guides/word/wordcraft-report-clip.mp4?v=988079ec08",
  poster: "/store-preview/guides/word/wordcraft-report-clip.webp?v=2d0ae3614f",
  width: 1280,
  height: 800,
  alt: "A travel report about Yosemite in WordCraft. The page scrolls from the title photo down to a chart of monthly visits with a comment beside it, then back to the top.",
  caption:
    "WordCraft uses Word’s tab names, so most commands are where you’d look for them.",
};

export const lightcraftNightfall: StudyClip = {
  src: "/store-preview/guides/lightroom/lightcraft-nightfall-clip.mp4?v=6d74153c40",
  poster:
    "/store-preview/guides/lightroom/lightcraft-nightfall-clip.webp?v=4b7a0e7a96",
  width: 1280,
  height: 800,
  alt: "A white lighthouse, a wooden house and a windswept tree by the sea in LightCraft. A gradient moves down the photo and darkens it from the sky to the fence, then moves back up.",
  caption:
    "In LightCraft’s web edition, drag a gradient down the photo and it gets darker from the top.",
};
