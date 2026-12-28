/** Pixel sizes of gallery pictures that aren’t 8:5, so the frame fits them. */
const sizes = new Map<string, { width: number; height: number }>([
  [
    "/store-preview/guides/ableton-live/ableton-live-main.webp",
    { width: 2703, height: 2161 },
  ],
  [
    "/store-preview/guides/acrobat/cover-acrobat.webp",
    { width: 2000, height: 1202 },
  ],
  [
    "/store-preview/guides/acrobat/document-acrobat.webp",
    { width: 2000, height: 1202 },
  ],
  [
    "/store-preview/guides/acrobat/edit-acrobat.webp",
    { width: 2000, height: 1202 },
  ],
  [
    "/store-preview/guides/acrobat/organize-acrobat.webp",
    { width: 2000, height: 1202 },
  ],
  [
    "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp",
    { width: 1860, height: 1149 },
  ],
  [
    "/store-preview/guides/onenote/official-onenote.webp",
    { width: 768, height: 436 },
  ],
  [
    "/store-preview/guides/sibelius-alternatives/sibelius-ultimate-main.webp",
    { width: 2578, height: 1552 },
  ],
  [
    "/store-preview/guides/substance-3d-designer/stone-designer.webp",
    { width: 1920, height: 1049 },
  ],
  [
    "/store-preview/guides/word/contents-wordcraft.webp",
    { width: 2000, height: 1289 },
  ],
  [
    "/store-preview/guides/word/contract-wordcraft.webp",
    { width: 2000, height: 1289 },
  ],
  [
    "/store-preview/guides/word/letter-wordcraft.webp",
    { width: 2000, height: 1289 },
  ],
  [
    "/store-preview/guides/word/paper-wordcraft.webp",
    { width: 2000, height: 1289 },
  ],
  [
    "/store-preview/guides/wordcraft/letter-wordcraft.webp",
    { width: 2000, height: 1289 },
  ],
]);

/** Gallery pictures whose frame isn’t the picture’s edge. */
const borderless = new Set([
  // Clear margins around the window, or a see-through edge.
  "/store-preview/guides/apple-notes/notes-checklist-photo.webp",
  "/store-preview/guides/apple-notes/notes-tags-photo.webp",
  "/store-preview/guides/conductor/t3-phone.webp",
  "/store-preview/guides/gmail-alternatives/gmail-compose-by-google.webp",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-schedule-by-google.webp",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-booking-setup-by-google.webp",
  "/store-preview/guides/google-calendar-alternatives/google-calendar-conflict-check-by-google.webp",
  "/store-preview/guides/google-docs/assign-comment-google-docs.webp",
  "/store-preview/guides/google-docs/editor-google-docs.webp",
  "/store-preview/guides/google-docs/sharing-google-docs.webp",
  "/store-preview/guides/google-docs/version-history-google-docs.webp",
  "/store-preview/guides/google-docs/working-together-google-docs.webp",
  "/store-preview/guides/memos/memos-search.webp",
  "/store-preview/guides/midjourney/invoke-inpaint.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-calendar-week.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-import-pst.webp",
  "/store-preview/guides/outlook-alternatives/mailcraft-inbox.webp",
  "/store-preview/guides/typora/official-typora.webp",
  "/store-preview/guides/warp/blocks-mac.png",
  "/store-preview/guides/warp/editor-mac.png",
  // Their real size would move the page when you switch pictures.
  "/store-preview/guides/musescore/page-turns-musescore.webp",
  "/store-preview/guides/typora/label-typora.webp",
  "/store-preview/guides/typora/plan-typora.webp",
  "/store-preview/guides/typora/table-marktext.webp",
  "/store-preview/guides/typora/table-typora.webp",
  "/store-preview/samples/riviera-compositor-sun.webp",
  "/store-preview/samples/riviera-compositor.webp",
  "/store-preview/samples/riviera-photoshop.webp",
]);

export function pictureFrame(picture: {
  src: string;
  width?: number | undefined;
  height?: number | undefined;
}) {
  const size = picture.width ? picture : sizes.get(picture.src);
  return {
    width: size?.width,
    height: size?.height,
    border: !borderless.has(picture.src),
  };
}
