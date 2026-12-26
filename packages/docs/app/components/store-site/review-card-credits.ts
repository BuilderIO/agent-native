// i18n-raw-literal-disable-file: Review copy is published in English only.
import type { Credit } from "./guides/types";

const fjords: Credit = {
  text: "Footage by anotherview, CC BY 3.0",
  href: "https://commons.wikimedia.org/wiki/File:Aerial_imagery_of_fjords_and_rivers_in_Arctic_Norway.webm",
  license: "https://creativecommons.org/licenses/by/3.0/",
};

/**
 * Lines for the list under the reviews, by the address of the
 * card’s picture without its `?v=` version. They add to
 * the credit filed for a picture. Credits here replace the review's own.
 */
export const reviewCardCredits: Partial<
  Record<string, { note?: string; credits?: Credit[] }>
> = {
  "/store-preview/apps/comfyui-butterfly-2.webp": {
    note: "No AI model used.",
  },
  "/store-preview/apps/immich.webp": {
    note: "Our own test server; some dates are made up.",
  },
  "/store-preview/apps/open-webui.webp": { note: "Sample chat written by us." },
  "/store-preview/guides/dbeaver/query-dbeaver.webp": {
    credits: [
      {
        text: "Airlines demo database by Postgres Professional",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    ],
  },
  "/store-preview/guides/finder/rustyfiles-dual.webp": {
    credits: [{ text: "Photos by NASA" }],
  },
  "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp":
    { note: "Shown with our Focus Blocks mod. Events are invented." },
  "/store-preview/guides/posthog/dashboard-posthog.webp": {
    note: "Self-hosted version, demo data.",
  },
  "/store-preview/guides/premiere-pro/main-shotcut.webp": { credits: [fjords] },
  "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp": {
    note: "Mac app.",
  },
  "/store-preview/mods/mail-priority-inbox.webp": {
    note: "Shown with our priority inbox mod.",
  },
};
