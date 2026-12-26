// i18n-raw-literal-disable-file: Review copy is published in English only.
import type { Credit } from "./guides/types";
import { works } from "./guides/works";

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
  "/store-preview/apps/open-webui.webp": { note: "Example answer." },
  "/store-preview/guides/dbeaver/query-dbeaver.webp": {
    credits: [works.airlines],
  },
  "/store-preview/guides/finder/rustyfiles-dual.webp": {
    credits: [{ text: "NASA. Cosmic Cliffs: NASA, ESA, CSA and STScI" }],
  },
  "/store-preview/guides/google-calendar-alternatives/calendar-focus-blocks-agent-native-calendar.webp":
    { note: "Shown with our Focus Blocks mod." },
  "/store-preview/guides/premiere-pro/main-shotcut.webp": {
    credits: [works.fjords],
  },
  "/store-preview/mods/mail-priority-inbox.webp": {
    note: "Shown with our Priority Inbox mod.",
  },
};
