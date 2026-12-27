// i18n-raw-literal-disable-file: Review copy is published in English only.
type CardPicture = {
  src: string;
  width: number;
  height: number;
  alt?: string;
  /** Shown on the card. Other credits are listed under the reviews. */
  note?: { text: string; href?: string };
};

/** Pictures for cards on the reviews page, in place of the review's own. */
export const reviewCardPictures: Partial<Record<string, CardPicture>> = {
  clips: {
    src: "/store-preview/guides/loom-alternatives/clips-recording.png",
    width: 2880,
    height: 1800,
  },
  "open-webui": {
    src: "/store-preview/apps/open-webui.webp",
    width: 2176,
    height: 1360,
  },
  posthog: {
    src: "/store-preview/guides/posthog/dashboard-posthog.webp?v=8ba03473d9ed",
    width: 1632,
    height: 1020,
    note: { text: "Example data." },
  },
};
