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
  gridcraft: {
    src: "/store-preview/interfaces/local-gridcraft.webp",
    width: 1440,
    height: 920,
  },
  immich: {
    src: "/store-preview/guides/immich/phone-backup-immich.webp",
    width: 1929,
    height: 1430,
    alt: "Three of Immich’s phone screens: the photo timeline, one photo and the backup page",
    note: { text: "Picture: Immich", href: "https://immich.app/" },
  },
  "open-webui": {
    src: "/store-preview/apps/open-webui.webp",
    width: 2176,
    height: 1360,
  },
  posthog: {
    src: "/store-preview/guides/posthog/dashboard-posthog.webp",
    width: 1920,
    height: 1200,
  },
  stackedit: {
    src: "/store-preview/apps/stackedit.webp",
    width: 2880,
    height: 1800,
  },
  "super-productivity": {
    src: "/store-preview/apps/super-productivity-2.webp",
    width: 2880,
    height: 1800,
  },
  univer: {
    src: "/store-preview/workflows/office-univer.webp",
    width: 1440,
    height: 915,
  },
  zen: {
    src: "/store-preview/apps/zen.webp",
    width: 2176,
    height: 1360,
  },
};
