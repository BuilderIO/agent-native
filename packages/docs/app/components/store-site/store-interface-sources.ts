import type { Credit } from "./guides/types";

// Credited publisher examples are separate from the timed workflow captures.
export const publisherScreens: Partial<
  Record<
    string,
    {
      app: string;
      src: string;
      caption: string;
      /** A shorter description, when the caption also carries a notice. */
      alt?: string;
      source: string;
      /** Takes the place of the source link. */
      credit?: Credit;
      width?: number;
      height?: number;
    }
  >
> = {
  "ableton-live": {
    app: "Ableton Live",
    src: "/store-preview/interfaces/ableton-live-12.4-session-view.png",
    // Documentation only. Omit hero dimensions to keep the press image out of the decorative stack.
    caption: // i18n-ignore: Credited English-edition interface caption.
      "In Session View, the scene controls on the right launch a whole row of clips. Image from Ableton’s Live 12.4 press kit. Ableton AG has not authorized, sponsored or approved this independent guide. Ableton and Live are trademarks of Ableton AG.",
    source: "https://www.ableton.com/en/press/",
  },
  "vs-code": {
    app: "VS Code",
    src: "/store-preview/interfaces/devui-vs-code.png",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Visual Studio Code splits the workspace into editor groups. Here, two source files sit beside a Markdown preview.",
    source:
      "https://code.visualstudio.com/assets/docs/editing/userinterface/sidebyside.png",
    credit: {
      // i18n-ignore: Credited English-edition interface caption.
      text: "Side-by-side editor. © Microsoft Corporation. Creative Commons Attribution 3.0 United States. Unchanged PNG.",
      href: "https://code.visualstudio.com/assets/docs/editing/userinterface/sidebyside.png",
      license: "https://creativecommons.org/licenses/by/3.0/us/",
    },
  },
  "claude-code": {
    app: "Claude Code",
    src: "/store-preview/interfaces/claude-code-review.png",
    width: 2400,
    height: 1600,
    caption: "Claude Code on desktop groups proposed edits by file for review.", // i18n-ignore: Credited English-edition interface caption.
    source:
      "https://claude.com/resources/articles/preview-review-and-merge-with-claude-code",
  },
  "google-chrome": {
    app: "Google Chrome",
    src: "/store-preview/interfaces/devui-google-chrome.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Google shows Gemini alongside a recipe in Chrome, with the phone view on the left. Google Chrome is a trademark of Google LLC. This guide isn’t endorsed by or affiliated with Google in any way.",
    alt: "Google shows Gemini alongside a recipe in Chrome, with the phone view on the left.", // i18n-ignore: Credited English-edition interface caption.
    width: 2020,
    height: 1137,
    source: "https://www.google.com/chrome/",
  },
  warp: {
    app: "Warp",
    src: "/store-preview/interfaces/devui-warp.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Warp shows the task list beside a code review with inline changes.",
    source: "https://www.warp.dev/press",
  },
  chatgpt: {
    app: "ChatGPT",
    src: "/store-preview/interfaces/devui-chatgpt.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "A custom GPT answers a question about embedding models after consulting an external service.",
    source:
      "https://github.com/openai/openai-cookbook/blob/main/images/azure-rag-quickstart-gpt.png",
  },
  miro: {
    app: "Miro",
    src: "/store-preview/interfaces/devui-miro.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Miro’s sample CSV import app turns a file into a branching mind map on the board.",
    source:
      "https://github.com/miroapp/app-examples/tree/main/examples/csv-to-mindmap",
  },
  lucidchart: {
    app: "Lucidchart",
    src: "/store-preview/interfaces/devui-lucidchart.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Lucidchart’s sample rental car extension places vehicle records on the canvas as editable shapes.",
    source:
      "https://github.com/lucidsoftware/sample-lucid-extensions#rental-car-manager--starter",
  },
  notion: {
    app: "Notion",
    src: "/store-preview/interfaces/notesui-notion.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Notion keeps the marketing calendar in view while the fall campaign opens in a side panel.",
    source:
      "https://notion.notion.site/Media-Kit-205535b1d9c4440497a3d7a2ac096286",
  },
  onenote: {
    app: "Microsoft OneNote",
    src: "/store-preview/interfaces/notesui-onenote.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Microsoft OneNote for Mac shows handwritten annotations beside a hummingbird diagram. Picture by Microsoft.",
    source:
      "https://support.microsoft.com/en-us/onenote/media/on16-onenote2016-mac-screenshot.png",
  },
  typora: {
    app: "Typora",
    src: "/store-preview/interfaces/notesui-typora.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Typora lists matching files in the sidebar and highlights the search term in the open document.",
    source: "https://typora.io/presskit.zip",
  },
  pitch: {
    app: "Pitch",
    src: "/store-preview/interfaces/notesui-pitch.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Pitch shows slide thumbnails on the left and the steps Pitch Agent took to build the deck on the right.",
    source:
      "https://drive.google.com/file/d/1iZXivKBsQzALrYzYz5JOjJCyhx-tHrSF/view",
  },
  outlook: {
    app: "Microsoft Outlook",
    src: "/store-preview/interfaces/notesui-outlook.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Microsoft Outlook’s Message List settings show where to split incoming mail into Focused and Other. Picture by Microsoft.",
    source:
      "https://support.microsoft.com/en-us/outlook/media/email-settings-focused-updated.png",
  },
  todoist: {
    app: "Todoist",
    src: "/store-preview/interfaces/notesui-todoist.webp",
    caption: // i18n-ignore: Credited English-edition interface caption.
      "Todoist’s Today view brings tasks from three projects into one list, with scheduled times under the first two.",
    source: "https://www.todoist.com/brand-assets/todoist-screenshots.zip",
  },
};

// Signed-out captures. See scripts/store-evidence/web-interfaces.md.
export const webScreens: Partial<
  Record<string, { src: string; alt: string; caption: string }>
> = {
  "google-calendar": {
    src: "/store-preview/interfaces/web-google-calendar.png",
    alt: "Thanksgiving Day details over the November 2026 grid in Google Calendar’s public holiday calendar", // i18n-ignore: English guide screenshot.
    caption: // i18n-ignore: English guide screenshot.
      "Google’s public calendar opens holiday details over the month. The popover includes a link to copy the event to your own calendar.",
  },
  amplitude: {
    src: "/store-preview/interfaces/web-amplitude.png",
    alt: "Amplitude dashboard with five product categories and a table of average cart values", // i18n-ignore: English guide screenshot.
    caption: // i18n-ignore: English guide screenshot.
      "Digital content leads by purchases, while fashion has the highest average cart value in this sample.",
  },
  capcut: {
    src: "/store-preview/interfaces/web-capcut.png",
    alt: "A mint-green title selected above a three-second text clip in CapCut", // i18n-ignore: English guide screenshot.
    caption: // i18n-ignore: English guide screenshot.
      "CapCut’s web editor keeps text templates on the left and formatting controls on the right. The orange clip shows how long the title stays on screen.",
  },
  tinypng: {
    src: "/store-preview/interfaces/web-tinypng.png",
    alt: "TinyPNG’s empty drop zone with automatic conversion to AVIF and WebP selected", // i18n-ignore: English guide screenshot.
    caption: // i18n-ignore: English guide screenshot.
      "TinyPNG lets you choose several output formats before uploading a batch. Here, AVIF and WebP are selected.",
  },
  manus: {
    src: "/store-preview/interfaces/web-manus-slides.png",
    alt: "An unsent weekly sales report prompt above four presentation templates in Manus", // i18n-ignore: English guide screenshot.
    caption: // i18n-ignore: English guide screenshot.
      "In Manus, you can choose a slide count and browse templates while you write the brief. This draft requests 8 to 12 slides.",
  },
};

export const interfaceReferences: Partial<Record<string, string>> = {
  acrobat:
    "https://helpx.adobe.com/acrobat/desktop/get-started/learn-the-basics/workspace.html",
  "after-effects":
    "https://helpx.adobe.com/after-effects/desktop/get-started/get-familiar-with-the-interface/workspaces-panels-viewers.html",
  "apple-notes":
    "https://support.apple.com/guide/notes/view-your-notes-apd8b73d28be/mac",
  arc: "https://start.arc.net/cure-tab-overload",
  autocad:
    "https://help.autodesk.com/view/ACD/2026/ENU/?guid=ACD_FOUNDATIONS_MAIN1",
  conductor: "https://www.conductor.build/docs/first-workspace",
  cursor: "https://cursor.com/changelog/3-0",
  dropbox: "https://learn.dropbox.com/video-library/install-dropbox",
  gmail:
    "https://support.google.com/a/users/answer/9789873?co=GENIE.Platform%3DDesktop&hl=en",
  loom: "https://support.atlassian.com/loom/docs/get-started-with-loom-for-macos",
  omnigraffle:
    "https://support.omnigroup.com/documentation/omnigraffle/mac/7.19/en/basic-concepts/",
  superhuman:
    "https://help.superhuman.com/hc/en-us/articles/46005636204941-Custom-Split-Inbox",
  "google-calendar":
    "https://calendar.google.com/calendar/embed?src=en.usa%23holiday%40group.v.calendar.google.com&ctz=America%2FLos_Angeles&hl=en&mode=MONTH&dates=20261101%2F20261201",
  capcut: "https://www.capcut.com/editor",
  tinypng: "https://tinypng.com/",
  manus: "https://manus.im/",
  "premiere-pro":
    "https://helpx.adobe.com/premiere/desktop/get-started/customize-the-project-panel/customize-the-position-of-the-project-panel.html",
  "final-cut-pro":
    "https://support.apple.com/guide/final-cut-pro/final-cut-pro-interface-ver92bd100a/mac",
  audition:
    "https://helpx.adobe.com/audition/desktop/workspace-and-setup/viewing-zooming-navigating-audio.html#basic_components_of_the_editors",
  "ableton-live": "https://www.ableton.com/en/live-manual/12/first-steps/",
  sibelius: "https://www.avid.com/resource-center/sibelius-july-2025-release",
  illustrator:
    "https://helpx.adobe.com/illustrator/desktop/get-started/learn-the-basics/workspace-overview.html",
  lightroom:
    "https://helpx.adobe.com/lightroom/desktop/edit-photos/edit-photos.html",
  indesign:
    "https://helpx.adobe.com/indesign/desktop/get-started/settings-and-preferences/create-and-manage-workspaces.html",
  midjourney:
    "https://docs.midjourney.com/hc/en-us/articles/33329329805581-Modifying-Your-Creations",
  solidworks:
    "https://blogs.solidworks.com/products/solidworks/3dexperience-works-lesson-1-getting-started-with-solidworks-and-the-platform/",
  "substance-3d-designer":
    "https://experienceleague.adobe.com/en/docs/substance-3d-designer/using/workspace/interface",
  "substance-3d-painter":
    "https://experienceleague.adobe.com/en/docs/substance-3d-painter/using/home",
  pixelmator:
    "https://support.apple.com/guide/pixelmator-pro/pixelmator-pro-interface-pix96e754af4/4.4/mac/26",
};
