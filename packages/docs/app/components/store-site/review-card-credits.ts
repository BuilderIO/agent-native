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
  "/store-preview/apps/zen.webp": {
    credits: [
      {
        text: "Photo: The Blue Marble, NASA/Apollo 17 crew, public domain",
        href: "https://commons.wikimedia.org/wiki/File:The_Earth_seen_from_Apollo_17.jpg",
      },
      {
        text: "Photo: Earthrise, NASA/Bill Anders, public domain",
        href: "https://commons.wikimedia.org/wiki/File:NASA-Apollo8-Dec24-Earthrise.jpg",
      },
    ],
  },
  "/store-preview/guides/audacity/main-audacity.webp": {
    credits: [
      {
        text: "Narration: Farthest North, LibriVox, public domain. Music: Frost Waltz, Reawakening and Ascending the Vale by Kevin MacLeod (incompetech.com), CC BY 4.0",
        license: "https://creativecommons.org/licenses/by/4.0/",
      },
    ],
  },
  "/store-preview/guides/dbeaver/query-dbeaver.webp": {
    credits: [
      {
        text: "Airlines demo database by Postgres Professional",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    ],
  },
  "/store-preview/guides/figma-alternatives/mountain-weather-openpencil.webp": {
    note: "Our own build, shown with a mod.",
  },
  "/store-preview/guides/finder/rustyfiles-dual.webp": {
    credits: [{ text: "Photos by NASA" }],
  },
  "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp":
    { note: "Shown with our Focus Blocks mod. Events are invented." },
  "/store-preview/guides/google-chrome/brave-tabs.webp": {
    note: "Invented local magazine.",
    credits: [
      {
        text: "Photo: Sunrise Over Moraine Lake by Andrew Svk, Unsplash License",
        href: "https://unsplash.com/photos/00VPCxkLBbo",
      },
      {
        text: "Photo: Matterhorn by Tingwei Zhang, Unsplash License, cropped",
        href: "https://unsplash.com/photos/majestic-snow-capped-matterhorn-peak-under-a-clear-blue-sky-3GQEHUHzghw",
      },
      {
        text: "Photo: Heceta Head Lighthouse, Carol M. Highsmith Archive, Library of Congress, cropped",
        href: "https://www.loc.gov/item/2011630340/",
      },
    ],
  },
  "/store-preview/guides/graphviz-review/circle-graphviz.webp": {
    credits: [
      {
        text: "Routes from the Airlines demo database by Postgres Professional",
        href: "https://postgrespro.com/community/demodb",
        license: "MIT",
      },
    ],
  },
  "/store-preview/guides/musescore/score-musescore.webp": {
    credits: [
      {
        text: "Beethoven, Grosse Fuge, Op. 133, from OpenScore String Quartets, CC0",
        href: "https://musescore.com/user/37221589/scores/10502527",
      },
    ],
  },
  "/store-preview/guides/onenote/page-notecraft.webp": {
    credits: [
      {
        text: "Prints by Katsushika Hokusai, from The Met’s Open Access collection",
        href: "https://www.metmuseum.org/art/collection/search/45434",
      },
    ],
  },
  "/store-preview/guides/openslide-review/agent-openslide.webp": {
    note: "Earlier terminal version.",
  },
  "/store-preview/guides/posthog/dashboard-posthog.webp": {
    note: "Self-hosted version, demo data.",
  },
  "/store-preview/guides/premiere-pro/main-shotcut.webp": { credits: [fjords] },
  "/store-preview/guides/substance-3d-designer/tile-graph-materialcraft.webp": {
    note: "Mac app.",
  },
  "/store-preview/mods/code-server-vertical-tabs-detail.webp": {
    note: "Shown with our vertical tabs mod.",
  },
  "/store-preview/mods/mail-priority-inbox.webp": {
    note: "Shown with our priority inbox mod.",
  },
  "/store-preview/workflows/office-univer.webp": {
    note: "In our own test page.",
  },
};
