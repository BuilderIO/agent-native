import videos from "../../../../mods/desktop/store/store-mod-videos.json";
import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import {
  type AppGroupId,
  apps,
  canPromote,
  isListed,
  isReleased,
  groupForApp,
  withdrawnMods,
} from "./store-content";
import { publicHost, unlistedHosts } from "./store-mod-hosts";

/**
 * A clip with `alone` plays by itself on its mod page in place of the before
 * and after pictures, over a still of its finished result. Cards and rows start on
 * that still too, so the picture matches the clip.
 */
export type ModClip = StoreClip & {
  alone?: {
    poster: string;
    alt: string;
  };
};

const siteClips: Record<string, ModClip> = {
  "notecraft-show-backlinks": {
    src: "/store-preview/mods/notecraft-show-backlinks.mp4?v=a0f4c772d5",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/notecraft-show-backlinks-result.webp?v=dd00d30b6e",
      alt: "NoteCraft page with the Backlinks panel listing three invented referring paragraphs.",
    },
  },
  "notecraft-find-broken-links": {
    src: "/store-preview/mods/notecraft-find-broken-links.mp4?v=ba6bedbe59",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/notecraft-find-broken-links-result.webp?v=84150b8209",
      alt: "NoteCraft Broken links panel listing unresolved invented local targets.",
    },
  },
  "svgedit-select-matching-paint": {
    src: "/store-preview/mods/svgedit-select-matching-paint.mp4?v=dfb860efc9",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/svgedit-select-matching-paint-result.webp?v=18b123eb43",
      alt: "SVG-Edit with three matching blue shapes selected by fill color.",
    },
  },
  "excalidraw-code-window": {
    src: "/store-preview/mods/excalidraw-code-window.mp4?v=158e9852ac",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/excalidraw-code-window-result.webp?v=7c0572676f",
      alt: "Oregon coast trip board in Excalidraw. A dark code window opens, its sample code is replaced with a short TypeScript trip list, and then the window is removed.",
    },
  },
  "excalidraw-dark": {
    src: "/store-preview/mods/excalidraw-dark.mp4?v=e3842c5716",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/excalidraw-dark-result.webp?v=806dbb8d59",
      alt: "An Excalidraw board for a lighthouse coast trip in light mode. A smooth wipe reveals Fixed Dark Mode on a true-black canvas while the photo of Point Montara keeps its natural colors.",
    },
  },
  "excalidraw-highlight-words": {
    src: "/store-preview/mods/excalidraw-highlight-words.mp4?v=29facd1a13",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/excalidraw-highlight-words-result.webp?v=a6e154922b",
      alt: "On the Oregon coast board, the words Friday 3pm in Leave Friday 3pm, bring the camera are highlighted yellow.",
    },
  },
  "excalidraw-paste-table": {
    src: "/store-preview/mods/excalidraw-paste-table.mp4?v=e7868dc063",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/excalidraw-paste-table-result.webp?v=d659a0d052",
      alt: "A Day/Stop/Plan table appears in the empty middle of the Oregon coast board.",
    },
  },
  "excalidraw-select-branch": {
    src: "/store-preview/mods/excalidraw-select-branch.mp4?v=3bc345fcbb",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/excalidraw-select-branch-result.webp?v=74c7e72ead",
      alt: "Excalidraw coast board: the Newport and Crab lunch boxes turn light yellow, then pink again.",
    },
  },
  "excalidraw-tidy-diagram": {
    src: "/store-preview/mods/excalidraw-tidy-diagram-coast.mp4?v=e13fd28413",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/excalidraw-tidy-diagram-coast-result.webp?v=e544b94d94",
      alt: "Oregon coast board: scattered boxes with crossing arrows become a tidy tree, with Leave Friday above Cannon Beach, Newport and Heceta Head, and Sunset walk, Crab lunch and Lighthouse below.",
    },
  },
  "figcraft-simulate-colorblindness": {
    src: "/store-preview/mods/figcraft-simulate-colorblindness.mp4?v=f31af9b3d7",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-simulate-colorblindness-result.webp?v=85f7d5270d",
      alt: "FigCraft with a travel page called Where to next?. A smooth wipe reveals deuteranopia color vision simulation: the red button and red flowers look olive, and the pink desert sky looks yellow and gray.",
    },
  },
  "figcraft-stress-test-text": {
    src: "/store-preview/mods/figcraft-stress-test-text.mp4?v=2416aeeed8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-stress-test-text-result.webp?v=2727b9d3d1",
      alt: "FigCraft with a coffee item screen beside its stressed copy, where longer accented text runs into the price and past the edge.",
    },
  },
  "opendaw-strip-silence": {
    src: "/store-preview/mods/opendaw-strip-silence.mp4?v=a4d38783a8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/opendaw-strip-silence-result.webp?v=74b3d69857",
      alt: "In openDAW, Strip silence splits one audio clip into three phrases without the gaps. Undo then restores the clip.",
    },
  },
  "openpencil-simulate-colorblindness": {
    src: "/store-preview/mods/openpencil-simulate-colorblindness.mp4?v=c0b030bab1",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-simulate-colorblindness-result.webp?v=202b2b0815",
      alt: "In OpenPencil, a smooth wipe compares a wildflower poster in normal color against deuteranopia simulation, turning the red poppies and green leaves olive and brown.",
    },
  },
  "openpencil-preview-breakpoints": {
    src: "/store-preview/mods/openpencil-preview-breakpoints.mp4?v=e1b9d7e0ba",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-preview-breakpoints-result.webp?v=c21c7d9105",
      alt: "Preview breakpoints showing a shop page at phone, tablet and desktop widths side by side; the phone view stacks its cards in one column, then the preview closes back to the editor.",
    },
  },
  "photocraft-darkroom": {
    src: "/store-preview/mods/photocraft-darkroom.mp4?v=39edee143c",
    width: 1280,
    height: 720,
  },
  "photocraft-separate-texture": {
    src: "/store-preview/mods/photocraft-separate-texture.mp4?v=8116308ed5",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/photocraft-separate-texture-result.webp?v=10969ea3b5",
      alt: "In PhotoCraft, a generated picture of an orange with water drops is split into Tone and Texture layers. The texture shows in gray first. Then the step is undone.",
    },
  },
  "photocraft-check-fringes": {
    src: "/store-preview/mods/photocraft-check-fringes.mp4?v=782f651f60",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/photocraft-check-fringes-result.webp?v=b53b3109f8",
      alt: "In PhotoCraft’s Select and Mask, Check fringes shows the light edge along the Heceta Head coastline on a dark background, then on a light one. Then it is turned off.",
    },
  },
  "vectorcraft-compare-gaps": {
    src: "/store-preview/mods/vectorcraft-compare-gaps.mp4?v=2b2179b3d5",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/vectorcraft-compare-gaps-result.webp?v=015e9b245e",
      alt: "In VectorCraft, an orange band marks the wide gap between two of six selected trail badges, labelled 48 pixels against a typical 24.",
    },
  },
  "filmcraft-zoom-clicks": {
    src: "/store-preview/mods/filmcraft-zoom-clicks.mp4?v=63abed0330",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/filmcraft-zoom-clicks-result.webp?v=63e534c1de",
      alt: "In FilmCraft, Zoom clicks turns three pasted click positions into Position and Scale keyframes on a sunset clip. Then one undo takes them away again.",
    },
  },
  "cadcraft-group-circles": {
    src: "/store-preview/mods/cadcraft-group-circles.mp4?v=0cc1bdba14",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/cadcraft-group-circles-result.webp?v=f289c1e9af",
      alt: "Three circles in a CADCraft drawing. Group circles in the Tools menu counts two of one diameter and one of another, with center coordinates. Then the window closes.",
    },
  },
  "cadcraft-total-paths": {
    src: "/store-preview/mods/cadcraft-total-paths.mp4?v=c0ee0a77ce",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/cadcraft-total-paths-result.webp?v=5c959d8aaa",
      alt: "Three circles in a CADCraft drawing. Total paths in the Tools menu adds up their lengths to 24.515 drawing units and shows the total by layer. Then the window closes.",
    },
  },
  "openpencil-stress-test-text": {
    src: "/store-preview/mods/openpencil-stress-test-text.mp4?v=f79d914db8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-stress-test-text-result.webp?v=c82b5c0b5c",
      alt: "A board with three trip cards in OpenPencil. Stress test text puts a copy beside it with longer words, so you can compare how they fit. Then the copy is dismissed.",
    },
  },
  "texturecraft-budget-maps": {
    src: "/store-preview/mods/texturecraft-budget-maps.mp4?v=c9c480664f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/texturecraft-budget-maps-result.webp?v=dd7de98d36",
      alt: "In TextureCraft, Budget maps lists how much memory the texture maps of a brick vase and its stand need. Choosing compressed formats without mip levels lowers the total from 29.33 MB to 7 MB. Then the window closes.",
    },
  },
  "texturecraft-check-seams": {
    src: "/store-preview/mods/texturecraft-check-seams.mp4?v=94858f8277",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/texturecraft-check-seams-result.webp?v=641f96fe2d",
      alt: "In TextureCraft, Check seams lists four places where a brick texture doesn’t match at its top and bottom edges and circles them on the flat view. With the Normal map chosen, it reports a clean wrap. Then the window closes.",
    },
  },
  "squoosh-batch-compression": {
    src: "/store-preview/mods/squoosh-batch-compression.mp4?v=56e3c84188",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/squoosh-batch-compression-result.webp?v=6313cb90b4",
      alt: "Squoosh landing page, three photos dropped in, batch sheet compressing them from 2.06 MB to 558 kB and holding on the results, then closing back to the landing page.",
    },
  },
  "squoosh-crop-freely": {
    src: "/store-preview/mods/squoosh-crop-freely.mp4?v=24d1f2de82",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/squoosh-crop-freely-result.webp?v=25b375c82a",
      alt: "In Squoosh, a mountain photo is cropped to a 640 by 440 section of the ridge, then restored.",
    },
  },
  "squoosh-limit-size": {
    src: "/store-preview/mods/squoosh-limit-size.mp4?v=e5f7097063",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/squoosh-limit-size-result.webp?v=9ae4292812",
      alt: "In Squoosh, a photo of an old bus in the desert with a 200 KB limit drops to quality 10 and 193 kB, then returns to its earlier settings.",
    },
  },
  "vectorcraft-flag-fractional-edges": {
    src: "/store-preview/mods/vectorcraft-flag-fractional-edges.mp4?v=5f6615f2fb",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/vectorcraft-flag-fractional-edges-result.webp?v=f1862cd102",
      alt: "A sheet of 18 app icons in VectorCraft. A smooth wipe reveals Flag Fractional Edges outlining three icons and labeling which edges sit half a pixel off.",
    },
  },
  "squoosh-choose-background": {
    src: "/store-preview/mods/squoosh-choose-background.mp4?v=a2c46a7538",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/squoosh-choose-background-result.webp?v=e65e6999a1",
      alt: "A made-up harbor-logo.png image with a transparent top band in Squoosh, rendered black on the MozJPEG side. A smooth wipe reveals Background enabled with #88C8F9, filling the transparent top with light blue and bringing the output from 3.56 kB to 3.45 kB.",
    },
  },
  "squoosh-presets": {
    src: "/store-preview/mods/squoosh-presets.mp4?v=19c5afa727",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/squoosh-presets-result.webp?v=23a468eca6",
      alt: "Squoosh opens a lighthouse photo. Web hero shows a 221 kB AVIF and Avatar shows a 406 kB WebP. The clip switches back to Web hero, then returns to the start page.",
    },
  },
  "super-productivity-focus3": {
    src: "/store-preview/mods/super-productivity-focus3.mp4?v=47521b0b4c",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/super-productivity-focus3-result.webp?v=1df6d9631b",
      alt: "Super Productivity's Today list with ten tasks, two of them starred. Starring a third leaves only the three starred tasks open; removing its star brings the full list back.",
    },
  },
  "openpencil-remap-fonts": {
    src: "/store-preview/mods/openpencil-remap-fonts.mp4?v=3ecb2f701b",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-remap-fonts-result.webp?v=ffa6ca91ca",
      alt: "A Mountain Weather poster in OpenPencil. The Remap fonts dialog changes the handwritten title to Inter, then Undo restores it.",
    },
  },
  "lightcraft-blink-compare": {
    src: "/store-preview/mods/lightcraft-blink-compare.mp4?v=59d6e8979c",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/lightcraft-blink-compare-result.webp?v=257cd1ed24",
      alt: "LightCraft showing the Matterhorn side by side in black and white and in color. Blink Compare alternates the two at full size in the same spot, then returns to side by side.",
    },
  },
  "pdfcraft-agent-mentions": {
    src: "/store-preview/mods/pdfcraft-agent-mentions.mp4?v=c4495995ad",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/pdfcraft-agent-mentions-result.webp?v=4da606b8a9",
      alt: "A contract clause in PdfCraft. In the Comments panel, a comment tags @Claude asking what would trigger a renewal, and the comment posts to the thread.",
    },
  },
  "pdfcraft-find-blanks": {
    src: "/store-preview/mods/pdfcraft-find-blanks.mp4?v=5dc700228f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/pdfcraft-find-blanks-result.webp?v=ca49042ed8",
      alt: "A PDF of landscape pictures in PdfCraft. Find blank pages in the Edit menu selects two blank pages, and page 3 gets a blue frame in the thumbnails. Then the first page is selected again.",
    },
  },
  "actual-budget-check-balances": {
    src: "/store-preview/mods/actual-budget-check-balances.mp4?v=a2e81c828f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/actual-budget-check-balances-result.webp?v=07266d9db2",
      alt: "Actual Budget 26.12.0 with the Import From window open. The window closes to show the welcome screen, and Import my budget opens it again. Choosing nYNAB, then Check balances without importing, shows the results for a made-up YNAB export. Savings Jar is marked Different (Reported 50.00, Transactions 48.00) and Harbor Checking is marked Matches (125.00 and 125.00). Closing the results returns to the Import From window.",
    },
  },
  "actual-budget-find-repeats": {
    src: "/store-preview/mods/actual-budget-find-repeats.mp4?v=4247213c06",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/actual-budget-find-repeats-result.webp?v=82d3922df7",
      alt: "An Everyday account in Actual Budget 26.12.0 with two made-up Harbor Market rows for 42.50. Choosing Find possible duplicates from the account menu adds the Possible duplicates filter chip and shows Filtered balance: -85.00, then closing the chip restores the unfiltered register.",
    },
  },
  "pireel-import-captions": {
    src: "/store-preview/mods/pireel-import-captions.mp4?v=16c033bded",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/pireel-import-captions-result.webp?v=7c450cda26",
      alt: "A test-bars video on the timeline in Pireel 0.1.0. Clicking Import SRT brings in three made-up captions from a SubRip file, which appear in the transcript, preview and timeline. Undo removes them all together.",
    },
  },
  "openslide-speaker-teleprompter": {
    src: "/store-preview/mods/openslide-speaker-teleprompter.mp4?v=296e463c71",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openslide-speaker-teleprompter-result.webp?v=1c17c9b3b1",
      alt: "OpenSlide’s starter Product Launch Brief deck with a made-up speaker note. Choosing Speaker teleprompter from the Present menu shows the current slide, the next one and a timer beside the note. The note scrolls by itself at 2×, then the text grows from 36 to 40 px. Exit returns to the editor.",
    },
  },
  "openpencil-export-sets": {
    src: "/store-preview/mods/openpencil-export-sets.mp4?v=8b5adb4843",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-export-sets-result.webp?v=d8d9570a3d",
      alt: "A made-up Weekend ferry card in OpenPencil, with one 1x PNG row under Export. Clicking the plus beside Export adds a 2x row, and the “PNG 1x · 2x · 3x + SVG” button adds the missing 3x and SVG rows. Then the changes are undone and only the 1x row is left.",
    },
  },
  "openpencil-merge-shades": {
    src: "/store-preview/mods/openpencil-merge-shades.mp4?v=2c00b2dea5",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-merge-shades-result.webp?v=82ef3f0ba1",
      alt: "A Harbor Ferries departures board on warm cream with four white cards selected in OpenPencil, showing six nearly identical grays in Selection colors. A smooth wipe reveals Merge shades unifying all six grays into one 646B73 fill while preserving the cream canvas, white cards, coral button, and dark ink.",
    },
  },
  "excalidraw-export-grid": {
    src: "/store-preview/mods/excalidraw-export-grid.mp4?v=d55f05fa63",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/excalidraw-export-grid-result.webp?v=1338ed23d3",
      alt: "A rounded rectangle and an ellipse in Excalidraw’s Export image preview. Turning on Include grid adds light grid lines behind the shapes, then turning it off removes them.",
    },
  },
  "lightcraft-focus-peaking": {
    src: "/store-preview/mods/lightcraft-focus-peaking.mp4?v=31be20db76",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/lightcraft-focus-peaking-result.webp?v=151e468b44",
      alt: "A Heceta Head Lighthouse coastal cliffs photo zoomed to 100% in LightCraft’s Loupe view. Turning on Focus Peaking highlights sharp lighthouse, cliff, and treeline edges in amber while Exposure shifts up and resets back to 0.00.",
    },
  },
  "graphviz-shortest-route": {
    src: "/store-preview/mods/graphviz-shortest-route.mp4?v=a924b3a03e",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/graphviz-shortest-route-result.webp?v=fdfddad0ff",
      alt: "A cluster graph in Graphviz Online. Right-clicking start, choosing Shortest route and clicking b3 turns the three-edge path from start through a0 and a1 to b3 orange and dims the other nodes, then Escape clears it.",
    },
  },
  "graphviz-trace-branch": {
    src: "/store-preview/mods/graphviz-trace-branch.mp4?v=d8326e5cf9",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/graphviz-trace-branch-result.webp?v=eb6a3e0b99",
      alt: "A cluster graph in Graphviz Online. Right-clicking node a0 and choosing Trace branch keeps its branch of six nodes and seven edges bright and dims the rest, then Escape clears it.",
    },
  },
  "openslide-speaker-notes": {
    src: "/store-preview/mods/openslide-speaker-notes.mp4?v=1dd2aa0162",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openslide-speaker-notes-result.webp?v=f69153782e",
      alt: "The OpenSlide presenter console with the Product Launch Brief deck. After a 2-second target is set for the slide, its timer turns amber at 0:03. Then the target is cleared and the timer starts again from 0:00.",
    },
  },
  "univer-unpivot-columns": {
    src: "/store-preview/mods/univer-unpivot-columns.mp4?v=22c22a448f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/univer-unpivot-columns-result.webp?v=70f61b5477",
      alt: "A made-up table in Univer Sheets with items and monthly columns. Right-clicking the selection and choosing Unpivot columns opens a preview, and Create sheet adds Unpivoted Sheet1 with 12 rows of Item, Date and Value. Then the new sheet is removed and the original table is unchanged.",
    },
  },
  "code-server-ask-selection": {
    src: "/store-preview/mods/code-server-ask-selection.mp4?v=584101a6ed",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/code-server-ask-selection-result.webp?v=2a15226077",
      alt: "A made-up TypeScript file open in VS Code (OSS). Lines 16 to 18 are selected and Ask about selected code is run from the Command Palette. The status bar says the selection is copied and ready to paste in chat, then the selection is cleared.",
    },
  },
  "code-server-modern-workbench": {
    src: "/store-preview/mods/code-server-modern-workbench.mp4?v=0248b91b3b",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/code-server-modern-workbench-result.webp?v=8585bd00f7",
      alt: "A made-up TypeScript file open in VS Code (OSS). Selecting lines 24 to 27 and pressing Ctrl+K opens a question box labeled @welcome.ts:24-27 above the highlighted function, then Escape closes it.",
    },
  },
  "code-server-vertical-tabs": {
    src: "/store-preview/mods/code-server-vertical-tabs.mp4?v=1a3735ecd8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/code-server-vertical-tabs-result.webp?v=be5a12baf1",
      alt: "Five made-up TypeScript files open in VS Code (OSS). Typing .test in the Tabs sidebar narrows the list to cart.test.ts and tax.test.ts. With the filter cleared, clicking cart.test.ts opens that file, then the file explorer comes back.",
    },
  },
  "mailcraft-split-inbox": {
    src: "/store-preview/mods/mailcraft-split-inbox.mp4?v=a263fa8d75",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/mailcraft-split-inbox-result.webp?v=0a6166b02f",
      alt: "MailCraft’s built-in sample inbox. Choosing Split inbox from the By Date menu adds two tabs, Direct with 11 messages and Lists with 2. Lists shows a bill and a bookshop’s new arrivals, then the full inbox comes back.",
    },
  },
  "deckcraft-estimate-pacing": {
    src: "/store-preview/mods/deckcraft-estimate-pacing.mp4?v=84cab7e6ad",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/deckcraft-estimate-pacing-result.webp?v=77f74d3815",
      alt: "DeckCraft’s built-in Northern Lights deck with made-up speaker notes. Estimate pacing in the Slide Show tab lists slides 2 and 3, each 33 seconds over its one minute. Stepping through the list opens each slide, then the panel closes.",
    },
  },
  "effectcraft-find-busy-frames": {
    src: "/store-preview/mods/effectcraft-find-busy-frames.mp4?v=393fa68395",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/effectcraft-find-busy-frames-result.webp?v=5069de4b61",
      alt: "EffectCraft’s built-in sample composition. Choosing Find busy frames from the timeline’s context menu lists three stretches by how many layers overlap. Clicking the busiest, frames 150 to 284 with 7 layers, moves the playhead to its start.",
    },
  },
  "pdfcraft-find-duplicates": {
    src: "/store-preview/mods/pdfcraft-find-duplicates.mp4?v=afc94a900e",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/pdfcraft-find-duplicates-result.webp?v=381ac08e09",
      alt: "PdfCraft selects pages 4 and 6 of a travel guide and shows that they match pages 1 and 2.",
    },
  },
  "photocraft-layer-names": {
    src: "/store-preview/mods/photocraft-layer-names.mp4?v=989dbbff5a",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/photocraft-layer-names-result.webp?v=dc2b07ebd7",
      alt: "On a poster of the coast, PhotoCraft changes Spring to Summer in five layer names, then restores the original names.",
    },
  },
  "openpencil-copy-all-text": {
    src: "/store-preview/mods/openpencil-copy-all-text.mp4?v=f1764b1c24",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-copy-all-text-result.webp?v=04cd21fac7",
      alt: "In OpenPencil, the Harbor Ferries card is selected and the menu closes with a “Copied as text” confirmation.",
    },
  },
  "svgedit-merge-shades": {
    src: "/store-preview/mods/svgedit-merge-shades.mp4?v=692bd52812",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/svgedit-merge-shades-result.webp?v=0711457a1a",
      alt: "A harbor lighthouse illustration in SVG-Edit with five close blue water shapes, cream sky, and red-and-white lighthouse. A smooth wipe shows Merge shades unifying the five blue shapes into one #2563EB fill with a Merged 5 shapes toast while keeping the sky, lighthouse, and sailboat untouched.",
    },
  },
  "hyperframes-zoom-clicks": {
    src: "/store-preview/mods/hyperframes-zoom-clicks.mp4?v=a624e51bad",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/hyperframes-zoom-clicks-result.webp?v=539a62297e",
      alt: "A made-up ferry app recording in HyperFrames. After Zoom clicks reads a click log, the preview at three seconds zooms in on the Book ticket button that was clicked, with new marks on the timeline. Then the playhead goes back and undo removes the zoom.",
    },
  },
  "openpencil-spacing-guides": {
    src: "/store-preview/mods/openpencil-spacing-guides.mp4?v=95161d9481",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openpencil-spacing-guides-result.webp?v=a29a17396c",
      alt: "Four colored squares in a row in OpenPencil. With all four selected, Compare gaps shows two gray labels of 24 pixels and a red one of 40 where the gap is wider. Then the labels are hidden and the squares are deselected.",
    },
  },
  "deckcraft-flag-overflow": {
    src: "/store-preview/mods/deckcraft-flag-overflow.mp4?v=be56bc0fe0",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/deckcraft-flag-overflow-result.webp?v=07b1a5afba",
      alt: "DeckCraft’s built-in Northern Lights deck in the Slide Sorter. Flag overflow lists one text box that is too tall, on slide 1. Clicking it opens the slide with that subtitle selected, its second line below the box. Then the slides come back.",
    },
  },
  "soundcraft-select-alternates": {
    src: "/store-preview/mods/soundcraft-select-alternates.mp4?v=d85d1c2dbe",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/soundcraft-select-alternates-result.webp?v=24927b7f4e",
      alt: "SoundCraft’s built-in Midnight Groove project with the Keys MIDI editor open. Choosing Event and Select alternates highlights 85 alternating notes in white across the piano roll and velocity lane, then Escape clears the selection.",
    },
  },
  "soundcraft-strum-chords": {
    src: "/store-preview/mods/soundcraft-strum-chords.mp4?v=7939387cea",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/soundcraft-strum-chords-result.webp?v=f5be00e8b5",
      alt: "SoundCraft’s built-in Midnight Groove project with the Keys MIDI editor open. Choosing Event and Strum chords opens a dialog that previews a low-to-high stagger of 36 ticks per note. Apply strum delays 120 notes, then undo restores the original chords.",
    },
  },
  "openslide-loop-slides": {
    src: "/store-preview/mods/openslide-loop-slides.mp4?v=6c343f584d",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openslide-loop-slides-result.webp?v=cb14de601e",
      alt: "Open Slide with a made-up Product Launch Brief deck. Opening the Present menu and turning on Loop slides reveals Loop from (Slide 1) and Advance every (5 sec). Turning it off hides both settings, then the menu closes.",
    },
  },
  "univer-compare-sheets": {
    src: "/store-preview/mods/univer-compare-sheets.mp4?v=21b152ddf1",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/univer-compare-sheets-result.webp?v=03f53e51e3",
      alt: "Univer Sheets with a made-up stock table on Sheet1. Switching to the Comparison tab shows the three items whose case counts differ on Sheet2 (Rope 14 to 21, Difference 7; Brass cleat 9 to 4, Difference -5; Deck brush 17 to 19, Difference 2), then Sheet1 comes back.",
    },
  },
  "univer-formula-auditor": {
    src: "/store-preview/mods/univer-formula-auditor.mp4?v=2a62f6f8f8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/univer-formula-auditor-result.webp?v=6647ec7799",
      alt: "Univer Sheets with a made-up price list. Opening Formulas and Audit formulas opens the sidebar, and selecting cell D3 shows =B3*C3 (50) while highlighting precedent cells B3 and C3 in green, then the sidebar closes and the Start tab is opened again.",
    },
  },
  "univer-highlight-duplicates": {
    src: "/store-preview/mods/univer-highlight-duplicates.mp4?v=9d254b4d58",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/univer-highlight-duplicates-result.webp?v=d31c2fe830",
      alt: "Univer Sheets with a made-up guest list and the Highlight duplicates panel open. Selecting A1:E10 outlines twelve repeated values in orange, then clearing returns the sheet to the start.",
    },
  },
  "univer-keep-latest": {
    src: "/store-preview/mods/univer-keep-latest.mp4?v=21621044ce",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/univer-keep-latest-result.webp?v=5e39495358",
      alt: "Univer Sheets with a made-up inventory table containing repeated SKUs. Switching to the Latest records tab shows five rows (L-101 to L-105) with the newest date for each SKU, then Sheet1 comes back.",
    },
  },
  "univer-quick-pivot": {
    src: "/store-preview/mods/univer-quick-pivot.mp4?v=49d4290e1a",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/univer-quick-pivot-result.webp?v=b6c944e0d7",
      alt: "Univer Sheets with a made-up warehouse supply table and the Quick pivot panel open. Switching to the Quick pivot tab shows case totals by warehouse and item, then Sheet1 comes back.",
    },
  },
  "univer-split-rows": {
    src: "/store-preview/mods/univer-split-rows.mp4?v=b61c3b32d5",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/univer-split-rows-result.webp?v=0ff2fc2add",
      alt: "Univer Sheets with comma-separated guest lists in one column. Six of the seven lists are selected, and Split rows puts each of those guests on their own row in a new sheet. Then Sheet1 comes back.",
    },
  },
  "vscode-agent-workbench": {
    src: "/store-preview/mods/vscode-agent-workbench.mp4?v=4d29896a09",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/vscode-agent-workbench-result.webp?v=b03cecc2b5",
      alt: "Agent Workbench: a finished agent session opens, then the changes it made to a file, in one dark window. Then the first session opens again.",
    },
  },
  "openslide-skip-slides": {
    src: "/store-preview/mods/openslide-skip-slides.mp4?v=9024365138",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openslide-skip-slides-result.webp?v=cd69284cee",
      alt: "The Product Launch Brief deck in OpenSlide. Right-clicking slide 2 and choosing Skip slide dims its thumbnail and adds a crossed-eye badge, then Unskip slide brings it back.",
    },
  },
  "syncthing-test-ignores": {
    src: "/store-preview/mods/syncthing-test-ignores.mp4?v=cf67765dc9",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/syncthing-test-ignores-result.webp?v=b6ff0d1e98",
      alt: "The Ignore Patterns tab of a Harbor notes folder in Syncthing. After typing three patterns and four test paths, a table shows which paths are ignored or included and the first matching rule.",
    },
  },
  "materialcraft-trace-impact": {
    src: "/store-preview/mods/materialcraft-trace-impact.mp4?v=cf4031ed6e",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/materialcraft-trace-impact-result.webp?v=1cf9573467",
      alt: "A sample material graph in MaterialCraft with a 3D cube preview. Trace impact lists the two outputs the selected node affects, then highlights the path to Height.",
    },
  },
  "pireel-correct-all": {
    src: "/store-preview/mods/pireel-correct-all.mp4?v=ef4363d5eb",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/pireel-correct-all-result.webp?v=6f00905960",
      alt: "Made-up captions in Pireel with the typo “teh” in two places. Find and replace corrects both at once, then Undo brings the typos back.",
    },
  },
  "excalidraw-insert-equation": {
    src: "/store-preview/mods/excalidraw-insert-equation.mp4?v=1dbf393d8b",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/excalidraw-insert-equation-result.webp?v=abbe7ccc8b",
      alt: "A standard deviation board in Excalidraw. The Equation box turns pasted LaTeX into a typeset formula on the board, then Undo removes it.",
    },
  },
  "plannotator-check-overlaps": {
    src: "/store-preview/mods/plannotator-check-overlaps.mp4?v=9ed0ca598f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/plannotator-check-overlaps-result.webp?v=e602a754bc",
      alt: "A made-up Harbor app plan in Plannotator. One edit and one comment touch the same words, and Check overlaps marks both cards. Then both are deleted.",
    },
  },
  "plannotator-check-anchors": {
    src: "/store-preview/mods/plannotator-check-anchors.mp4?v=95aa30307d",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/plannotator-check-anchors-result.webp?v=96ed32bed5",
      alt: "A made-up Harbor app plan in Plannotator. Check anchors selects three links that go nowhere, one after another: #budgets, crew.md and notes/old.md.",
    },
  },
  "memos-split-headings": {
    src: "/store-preview/mods/memos-split-headings.mp4?v=22d5b87557",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/memos-split-headings-result.webp?v=f936973390",
      alt: "A Morning run note in Memos. Split headings opens a preview of three new memos, then Cancel closes it. No memo is created in this clip.",
    },
  },
  "memos-carry-unfinished": {
    src: "/store-preview/mods/memos-carry-unfinished.mp4?v=04b6d2cee3",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/memos-carry-unfinished-result.webp?v=b765646383",
      alt: "A Harbor week note in Memos. Carry unfinished creates a new memo with its three open tasks, then the new memo is deleted.",
    },
  },
  "wordcraft-find-repeats": {
    src: "/store-preview/mods/wordcraft-find-repeats.mp4?v=54f0d14b96",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/wordcraft-find-repeats-result.webp?v=ba488627a4",
      alt: "A made-up Pilot rollout plan in WordCraft. Choosing Review, Find repeats opens the side panel, selects the first repeated paragraph, clicks Next to highlight the matching copy in the document, then presses Escape to close the panel.",
    },
  },
  "wordcraft-check-acronyms": {
    src: "/store-preview/mods/wordcraft-check-acronyms.mp4?v=796fb3cc4d",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/wordcraft-check-acronyms-result.webp?v=49c79994a1",
      alt: "The Open Studio Handbook in WordCraft. Check acronyms opens a side panel and highlights the acronym API, which is never spelled out, then the panel closes.",
    },
  },
  "effectcraft-find-gaps": {
    src: "/store-preview/mods/effectcraft-find-gaps.mp4?v=e5c486547a",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/effectcraft-find-gaps-result.webp?v=4f977799b0",
      alt: "A sample video in EffectCraft with only the Lower Third layer showing. Find gaps lists two empty stretches and jumps to the first one, then the panel closes.",
    },
  },
  "designcraft-size-cover": {
    src: "/store-preview/mods/designcraft-size-cover.mp4?v=4428145854",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/designcraft-size-cover-result.webp?v=2111e315a2",
      alt: "The cover of a sample magazine in DesignCraft. Size cover opens a dialog with the full cover size and spine width, then closes without changing the layout.",
    },
  },
  "designcraft-weigh-copies": {
    src: "/store-preview/mods/designcraft-weigh-copies.mp4?v=1154541488",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/designcraft-weigh-copies-result.webp?v=6f7480824c",
      alt: "The cover of a sample magazine in DesignCraft. Weigh copies estimates 4.826 kg for 500 two-sided copies, then the dialog closes without changing the layout.",
    },
  },
  "filmcraft-copy-chapters": {
    src: "/store-preview/mods/filmcraft-copy-chapters.mp4?v=1c735c0bec",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/filmcraft-copy-chapters-result.webp?v=d364bb7067",
      alt: "A timeline in FilmCraft with three chapter markers. Copy chapters lists all three timestamps, ready to copy for YouTube, then the dialog closes.",
    },
  },
  "hyperframes-copy-chapters": {
    src: "/store-preview/mods/hyperframes-copy-chapters.mp4?v=c985d7be16",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/hyperframes-copy-chapters-result.webp?v=081946a8f1",
      alt: "A made-up Harbor Route scene in HyperFrames. Copy chapters lists six scene and narration timestamps, and the button changes to Copied. Then the dialog closes.",
    },
  },
  "hyperframes-linked-narration": {
    src: "/store-preview/mods/hyperframes-linked-narration.mp4?v=f6987da573",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/hyperframes-linked-narration-result.webp?v=e12d14aa74",
      alt: "A made-up Harbor Route scene in HyperFrames. The Narration panel changes a caption and replaces its audio clip, then brings the original back.",
    },
  },
  "mailcraft-check-audience": {
    src: "/store-preview/mods/mailcraft-check-audience.mp4?v=05e426488a",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/mailcraft-check-audience-result.webp?v=1ebea89088",
      alt: "A reply about a release checklist in MailCraft. Two people are added, and Check audience warns that one address is outside the company. Then the draft is thrown away without being sent.",
    },
  },
  "solidcraft-check-bed-fit": {
    src: "/store-preview/mods/solidcraft-check-bed-fit.mp4?v=c3e68ec271",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/solidcraft-check-bed-fit-result.webp?v=c4a35a6940",
      alt: "A plate with holes in SolidCraft. Check bed fit shows that the part fits the printer bed in all six positions. The clearance is changed to 25 mm, then the dialog closes.",
    },
  },
  "solidcraft-compare-blanks": {
    src: "/store-preview/mods/solidcraft-compare-blanks.mp4?v=6cc39e5e1d",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/solidcraft-compare-blanks-result.webp?v=90dc371f99",
      alt: "A plate with holes in SolidCraft. Compare blanks compares cutting the part from a rectangular block or a round bar, with the share of material used. Then the dialog closes.",
    },
  },
  "pdfcraft-split-spreads": {
    src: "/store-preview/mods/pdfcraft-split-spreads.mp4?v=24ebd3a7f0",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/pdfcraft-split-spreads-result.webp?v=c996dfae97",
      alt: "A made-up PDF with two spreads in PdfCraft. Split spreads shows where each one will be cut into a blue left page and a green right page, then the dialog closes without changing the file.",
    },
  },
  "mermaid-number-edges": {
    src: "/store-preview/mods/mermaid-number-edges.mp4?v=3e25a76d50",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/mermaid-number-edges-result.webp?v=4c5530b50e",
      alt: "A made-up online shop flowchart in Mermaid Live Editor. Number edges puts a number on every arrow, and clicking one highlights its line in the code. Then the numbers are cleared.",
    },
  },
  "mermaid-rename-node": {
    src: "/store-preview/mods/mermaid-rename-node.mp4?v=edcedc9bb6",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/mermaid-rename-node-result.webp?v=91cf302fcc",
      alt: "A made-up online shop flowchart in Mermaid Live Editor. Preview rename shows all five places where pay would become payment and leaves the labels alone. The editor applies the rename, then restores the original node ID.",
    },
  },
  "stackedit-check-anchors": {
    src: "/store-preview/mods/stackedit-check-anchors.mp4?v=52c0c5a134",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/stackedit-check-anchors-result.webp?v=b24f5c7e24",
      alt: "A made-up Harbor Guide note in StackEdit, with the text next to its preview. Check anchors lists three links to headings that don’t exist, then the dialog closes.",
    },
  },
  "stackedit-paste-table": {
    src: "/store-preview/mods/stackedit-paste-table.mp4?v=876421ff94",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/stackedit-paste-table-result.webp?v=97392257a6",
      alt: "A made-up Harbor fares note in StackEdit, with the text next to its preview. Pasted spreadsheet cells become a table, then undo removes it.",
    },
  },
  "pdfcraft-interleave-scans": {
    src: "/store-preview/mods/pdfcraft-interleave-scans.mp4?v=579cd536cd",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/pdfcraft-interleave-scans-result.webp?v=3041ef5b38",
      alt: "A made-up Harbor PDF in PdfCraft. Interleave scans previews how three front pages and three reversed back pages will alternate into a six-page file, creates the combined file, and closes it without saving.",
    },
  },
  "opendesign-check-tap-targets": {
    src: "/store-preview/mods/opendesign-check-tap-targets.mp4?v=9df47d973f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/opendesign-check-tap-targets-result.webp?v=218f9c643c",
      alt: "A made-up Harbor Ferries page in OpenDesign. Check tap targets lists five controls smaller than 44 by 44 pixels and draws a guide box around Print timetable, then closes.",
    },
  },
  "openslide-print-handouts": {
    src: "/store-preview/mods/openslide-print-handouts.mp4?v=bf3764741d",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/openslide-print-handouts-result.webp?v=333041ad65",
      alt: "A sample slide deck in OpenSlide. Print handouts formats the slides into handout pages with thumbnails and ruled note lines, then returns to the editor.",
    },
  },
  "excalidraw-slides": {
    src: "/store-preview/mods/excalidraw-slides.mp4?v=7d046effa4",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/excalidraw-slides-result.webp?v=8ce5c7fe5c",
      alt: "Three made-up Harbor frames on an Excalidraw board. Presentation mode steps full-screen from Harbor Plan to Ferry Routes to Saturday Schedule, then returns to the full board.",
    },
  },
  "code-server-route-comments": {
    src: "/store-preview/mods/code-server-route-comments.mp4?v=6fed0ef9f8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/code-server-route-comments-result.webp?v=6b73dd4b97",
      alt: "A made-up TypeScript file in code-server with a comment addressed to Claude. Choosing Review with Claude opens a side-by-side diff proposing padded hours and minutes, then closes without applying it.",
    },
  },
  "jsoncrack-create-patch": {
    src: "/store-preview/mods/jsoncrack-create-patch.mp4?v=ff494cd0ce",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/jsoncrack-create-patch-result.webp?v=e6aa4b59bf",
      alt: "Made-up Harbor sailings JSON next to its node graph in JSON Crack. Create patch compares a pasted target JSON and generates a two-step JSON Patch to copy, then closes.",
    },
  },
  "jsoncrack-find-outliers": {
    src: "/store-preview/mods/jsoncrack-find-outliers.mp4?v=7ff7a3c1f5",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/jsoncrack-find-outliers-result.webp?v=b1689c04f9",
      alt: "Six made-up Harbor sailings next to their node graph in JSON Crack. Find outliers highlights a sailing that is missing the minutes field in a bar at the top right, then clears.",
    },
  },
  "gridcraft-compare-sheets": {
    src: "/store-preview/mods/gridcraft-compare-sheets.mp4?v=ffac59e156",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/gridcraft-compare-sheets-result.webp?v=a0799ea874",
      alt: "A made-up two-sheet table in GridCraft. Compare sheets highlights the two cells that differ from Sheet2 and shows a summary bar at the top, then clears the highlights.",
    },
  },
  "materialcraft-find-dead-ends": {
    src: "/store-preview/mods/materialcraft-find-dead-ends.mp4?v=b2bf0430e0",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/materialcraft-find-dead-ends-result.webp?v=5672ef82e7",
      alt: "A node graph in MaterialCraft with two unlinked Directional blur nodes. Find dead ends opens in the top right showing 1 of 2 and frames the disconnected node, then closes back to the full graph.",
    },
  },
  "opendaw-select-alternates": {
    src: "/store-preview/mods/opendaw-select-alternates.mp4?v=d7e767cfc4",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/opendaw-select-alternates-result.webp?v=6559ae851d",
      alt: "A made-up eight-note hi-hat pattern in openDAW Studio. Select alternates highlights every second note, flips the selection to the other notes, then clears it.",
    },
  },
  "drawdb-copy-join": {
    src: "/store-preview/mods/drawdb-copy-join.mp4?v=47e04fbdd5",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/drawdb-copy-join-result.webp?v=c9c54714c1",
      alt: "A made-up five-table Harbor ferry schema in drawDB. Copy join picks bookings and harbors, shows the three-table SQL join to copy, and closes back to the diagram.",
    },
  },
  "pdfcraft-compare-ocr": {
    src: "/store-preview/mods/pdfcraft-compare-ocr.mp4?v=b3a3ce109f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/pdfcraft-compare-ocr-result.webp?v=8424183b2c",
      alt: "OCR Verify open on a two-page scan with Compare embedded text turned on. Running OCR lists two word differences, applies one replacement, and undoes it back to the start.",
    },
  },
  "figcraft-check-tap-zones": {
    src: "/store-preview/mods/figcraft-check-tap-zones.mp4?v=2a049cbf54",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-check-tap-zones-result.webp?v=096cf7be98",
      alt: "A made-up coffee order screen in FigCraft Dev Mode. Clicking Check tap zones and switching to 48 px highlights four undersized hotspots with amber dashed outlines and size badges, then Escape clears the outlines.",
    },
  },
  "figcraft-compare-gaps": {
    src: "/store-preview/mods/figcraft-compare-gaps.mp4?v=5a3c17b8d2",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-compare-gaps-result.webp?v=e57f1b5c16",
      alt: "Four squares in a row on a FigCraft canvas. Selecting them and opening Compare gaps labels the two 24 pixel gaps and highlights the wider 40 pixel gap in red, then clears the selection.",
    },
  },
  "figcraft-classic-tools": {
    src: "/store-preview/mods/figcraft-classic-tools.mp4?v=192c1efa36",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-classic-tools-result.webp?v=b09acaf822",
      alt: "A FigCraft travel page called Where to next? in the floating layout. A smooth wipe reveals Classic UI with the dark top bar, Layers on the left and Design on the right, while the travel cards stay in place.",
    },
  },
  "figcraft-export-presets": {
    src: "/store-preview/mods/figcraft-export-presets.mp4?v=d4e479d17f",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-export-presets-result.webp?v=bfb0267cc4",
      alt: "A selected rectangle in FigCraft. Opening Export presets checks PNG 1x and SVG in the preset menu, updates the Export summary, then removes the export row.",
    },
  },
  "figcraft-merge-shades": {
    src: "/store-preview/mods/figcraft-merge-shades.mp4?v=64efcfa073",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-merge-shades-result.webp?v=dea8e266b9",
      alt: "Six gray elements selected on the Where to next? travel page in FigCraft, with Merge shades showing 6 similar shades (#D5D8DA). A smooth wipe reveals the merged result with one consistent #D5D8DA fill.",
    },
  },
  "figcraft-swatch-pinning": {
    src: "/store-preview/mods/figcraft-swatch-pinning.mp4?v=2a8e75fcb8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/figcraft-swatch-pinning-result.webp?v=1fa09a0af6",
      alt: "The fill color picker open for a rectangle in FigCraft. Right-clicking the swatch pins it with a blue outline, then right-clicking again unpins it back to the start.",
    },
  },
  "gridcraft-unpivot-columns": {
    src: "/store-preview/mods/gridcraft-unpivot-columns.mp4?v=a2004dc7b8",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/gridcraft-unpivot-columns-result.webp?v=206fb6f27c",
      alt: "A two-row monthly table on Sheet1 in GridCraft. Data, Unpivot Columns creates a six-row unpivoted table on a new sheet, then Undo removes the new sheet back to the start.",
    },
  },
  "drawdb-find-unindexed-keys": {
    src: "/store-preview/mods/drawdb-find-unindexed-keys.mp4?v=5d269652fd",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/drawdb-find-unindexed-keys-result.webp?v=9415b3ba12",
      alt: "A five-table ferry schema in drawDB. Find unindexed keys opens a report listing the two foreign keys missing indexes, then closes back to the diagram.",
    },
  },
  "opendesign-comments": {
    src: "/store-preview/mods/opendesign-comments.mp4?v=68349c0c53",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/opendesign-comments-result.webp?v=f4d1a9c5d9",
      alt: "In an OpenDesign preview of Harbor Ferries, a click on the booking button in comment mode opens a feedback card. A note is typed, posted and then deleted. The comment count returns to zero.",
    },
  },
  "univer-match-names": {
    src: "/store-preview/mods/univer-match-names.mp4?v=1ea7c35ad4",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/univer-match-names-result.webp?v=f784754790",
      alt: "A guest list on Sheet1 in Univer Sheets. Right-clicking and choosing Match names opens the Match names sidebar and creates a Matched Names sheet showing matched, tie, and unmatched rows, then Undo removes the new sheet.",
    },
  },
  "super-productivity-quick-capture": {
    src: "/store-preview/mods/super-productivity-quick-capture.mp4?v=be4c0126d1",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/super-productivity-quick-capture-result.webp?v=1f1fdf57db",
      alt: "Three made-up tasks on Today in Super Productivity. Quick capture parses a typed task with a project, time, and duration, shows a Task added toast with Undo, then Undo removes it back to the start.",
    },
  },
  "super-productivity-freshstart": {
    src: "/store-preview/mods/super-productivity-freshstart.mp4?v=edefa775f9",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/super-productivity-freshstart-result.webp?v=13651e7241",
      alt: "Two made-up overdue tasks in Super Productivity. Selecting both and choosing Reschedule moves them to today with a confirmation bar and Undo button, then Undo restores them to the previous day.",
    },
  },
  "zed-compare-syntax": {
    src: "/store-preview/mods/zed-compare-syntax.mp4?v=a11dbacf73",
    width: 1280,
    height: 800,
    alone: {
      poster: "/store-preview/mods/zed-compare-syntax-result.webp?v=559a6a32e3",
      alt: "A made-up ferry file in Zed. Compare syntax opens a panel below the code. It says one expression changed, from “North” to “South”. Then the panel closes.",
    },
  },
  "syncthing-sync-help": {
    src: "/store-preview/mods/syncthing-sync-help.mp4?v=30a1f82e2b",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/syncthing-sync-help-result.webp?v=b9f0dc4c36",
      alt: "Syncthing with a made-up Harbor Schedules folder. Copy a sync report in the Help menu opens a short report without folder names, paths or device IDs. Copy changes to Copied, then Close returns to the start.",
    },
  },
  "photocraft-smooth-brush": {
    src: "/store-preview/mods/photocraft-smooth-brush.mp4?v=0c3e56b7bf",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/photocraft-smooth-brush-result.webp?v=d8e1e33a46",
      alt: "Drawing four loops in PhotoCraft with the Smooth brush mod; the line stays round.",
    },
  },
  "audacity-detect-plosives": {
    src: "/store-preview/mods/audacity-detect-plosives.mp4?v=13c5522334",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/audacity-detect-plosives-result.webp?v=103c28e905",
      alt: "In Audacity, the Detect plosives mod labels three low thumps in a synthetic voice recording. Undo removes the labels and restores the waveform view.",
    },
  },
  "audacity-tame-sibilance": {
    src: "/store-preview/mods/audacity-tame-sibilance.mp4?v=6a07be4158",
    width: 1280,
    height: 800,
    alone: {
      poster:
        "/store-preview/mods/audacity-tame-sibilance-result.webp?v=c1bb960a4b",
      alt: "In Audacity, Tame sibilance softens three harsh sibilant bursts in synthetic harmonic voice tones. Undo restores the original waveform.",
    },
  },
};

export function modVideo(mod: Mod): ModClip | undefined {
  const clips: Record<string, StoreClip> = videos;
  return siteClips[mod.id] ?? clips[mod.id];
}

/** Cards and rows hold back the clip of a mod people can’t install. */
export function modCardVideo(mod: Mod) {
  return withdrawnMods.has(mod.id) ? undefined : modVideo(mod);
}

export const mods = [
  { id: "simple-sidebar", app: "t3", width: 960, height: 600 },
  { id: "mail-priority-inbox", app: "mail", width: 992, height: 620 },
  { id: "figcraft-classic-tools", app: "figcraft", width: 2880, height: 1800 },
  {
    id: "calendar-conflict-preview",
    app: "calendar",
    width: 1440,
    height: 900,
  },
  { id: "browser-element-picker", app: "t3", width: 1440, height: 900 },
  { id: "mail-split-pane", app: "mail", width: 1248, height: 780 },
  {
    id: "excalidraw-code-window",
    app: "excalidraw",
    width: 2880,
    height: 1800,
  },
  { id: "inbox", app: "t3", width: 960, height: 600 },
  {
    id: "photocraft-history-wipe",
    app: "photocraft",
    width: 1280,
    height: 800,
  },
  { id: "calendar-focus-blocks", app: "calendar", width: 1860, height: 1215 },
  { id: "mail-compose-dock", app: "mail", width: 1440, height: 900 },
  { id: "mail-unanswered-questions", app: "mail", width: 912, height: 570 },
  { id: "calendar-meeting-briefs", app: "calendar" },
  { id: "pdfcraft-compare-ocr", app: "pdfcraft", width: 1280, height: 800 },
  {
    id: "hyperframes-linked-narration",
    app: "hyperframes",
    width: 2880,
    height: 1800,
  },
  { id: "squoosh-batch-compression", app: "squoosh", width: 1170, height: 942 },
  {
    id: "super-productivity-freshstart",
    app: "super-productivity",
    width: 1640,
    height: 1324,
  },
  {
    id: "super-productivity-focus3",
    app: "super-productivity",
    width: 2880,
    height: 1800,
  },
  { id: "dbeaver-assistant", app: "dbeaver", width: 1600, height: 1116 },
  { id: "excalidraw-slides", app: "excalidraw", width: 2880, height: 1800 },
  { id: "excalidraw-dark", app: "excalidraw", width: 2880, height: 1800 },
  { id: "last-project", app: "t3", width: 1280, height: 800 },
  { id: "opencode-review", app: "opencode", width: 960, height: 600 },
  { id: "photocraft-darkroom", app: "photocraft", width: 1280, height: 720 },
  { id: "figcraft-original-tabs", app: "figcraft", width: 2920, height: 1800 },
  { id: "appflowy-assistant", app: "appflowy", width: 1680, height: 1268 },
  { id: "figcraft-agent-mentions", app: "figcraft", width: 1200, height: 800 },
  {
    id: "photocraft-agent-mentions",
    app: "photocraft",
    width: 1200,
    height: 750,
  },
  {
    id: "appflowy-export-markdown",
    app: "appflowy",
    width: 1920,
    height: 1200,
  },
  {
    id: "brave-ask-my-tabs",
    app: "brave",
    width: 1600,
    height: 1000,
    openApp: true,
  },
  {
    id: "chrome-devtools-quick-ports",
    app: "chrome-devtools",
    width: 1280,
    height: 800,
  },
  {
    id: "chrome-devtools-responsive-bar",
    app: "chrome-devtools",
    width: 2200,
    height: 1116,
  },
  {
    id: "compositor-compare-edits",
    app: "compositor",
    width: 1180,
    height: 840,
    openApp: true,
  },
  {
    id: "codeedit-review-changes",
    app: "codeedit",
    width: 1480,
    height: 712,
    openApp: true,
  },
  { id: "dbeaver-copy-mermaid", app: "dbeaver", width: 1008, height: 630 },
  {
    id: "excalidraw-agent-mentions",
    app: "excalidraw",
    width: 2240,
    height: 1400,
  },
  {
    id: "excalidraw-export-grid",
    app: "excalidraw",
    width: 2880,
    height: 1800,
  },
  {
    id: "excalidraw-highlight-words",
    app: "excalidraw",
    width: 2880,
    height: 1800,
  },
  {
    id: "excalidraw-insert-equation",
    app: "excalidraw",
    width: 2048,
    height: 1280,
  },
  {
    id: "excalidraw-paste-table",
    app: "excalidraw",
    width: 2880,
    height: 1800,
  },
  { id: "figcraft-compare-gaps", app: "figcraft", width: 2880, height: 1800 },
  { id: "figcraft-export-presets", app: "figcraft", width: 2160, height: 1440 },
  { id: "figcraft-merge-shades", app: "figcraft", width: 1920, height: 1200 },
  {
    id: "figcraft-simulate-colorblindness",
    app: "figcraft",
    width: 2880,
    height: 1800,
  },
  { id: "vscode-canvas", app: "vscode", width: 2400, height: 1500 },
  {
    id: "vscode-live-component",
    app: "vscode",
    width: 1656,
    height: 1570,
  },
  { id: "vscode-agent-workbench", app: "vscode", width: 1440, height: 900 },
  { id: "vscode-code-move", app: "vscode", width: 1280, height: 800 },
  { id: "vscode-pr-map", app: "vscode", width: 1280, height: 800 },
  { id: "vscode-peel-stack", app: "vscode", width: 1280, height: 766 },
  { id: "figcraft-explode-layers", app: "figcraft", width: 2720, height: 1700 },
  {
    id: "figcraft-stress-test-text",
    app: "figcraft",
    width: 2880,
    height: 1800,
  },
  { id: "figcraft-swatch-pinning", app: "figcraft", width: 1024, height: 640 },
  {
    id: "ghostty-assistant-handoff",
    width: 1600,
    height: 860,
    app: "ghostty",
    openApp: true,
  },
  {
    id: "ghostty-fix-this-error",
    app: "ghostty",
    width: 1792,
    height: 1120,
    openApp: true,
  },
  {
    id: "ghostty-natural-language-terminal",
    app: "ghostty",
    width: 1536,
    height: 960,
    openApp: true,
  },
  { id: "ghostty-tag-agent", app: "ghostty", width: 1600, height: 1000 },
  {
    id: "ghostty-toggle-tabs",
    app: "ghostty",
    width: 2560,
    height: 1600,
    openApp: true,
  },
  {
    id: "helio-arpeggio-patterns",
    app: "helio",
    width: 832,
    height: 520,
    openApp: true,
  },
  {
    id: "helio-custom-scale",
    app: "helio",
    width: 1600,
    height: 1000,
    openApp: true,
  },
  {
    id: "lapce-review-changes",
    app: "lapce",
    width: 1480,
    height: 712,
    openApp: true,
  },
  {
    id: "mailspring-check-recipients",
    app: "mailspring",
    width: 1656,
    height: 1035,
  },
  {
    id: "mailspring-palette",
    app: "mailspring",
    width: 1920,
    height: 1200,
    openApp: true,
  },
  {
    id: "mailspring-smart-followups",
    app: "mailspring",
    width: 1920,
    height: 1200,
  },
  {
    id: "openclaw-prompt-preflight",
    app: "openclaw",
    width: 1280,
    height: 800,
    openApp: true,
  },
  {
    id: "openclaw-session-brief-export",
    app: "openclaw",
    width: 1280,
    height: 800,
    openApp: true,
  },
  { id: "opencode-diff-bookmarks", app: "opencode", width: 1920, height: 1200 },
  { id: "opendaw-select-alternates", app: "opendaw", width: 1248, height: 780 },
  { id: "opendaw-strip-silence", app: "opendaw", width: 2880, height: 1800 },
  {
    id: "openpencil-agent-mentions",
    app: "openpencil",
    width: 1408,
    height: 880,
  },
  {
    id: "openpencil-merge-shades",
    app: "openpencil",
    width: 1280,
    height: 800,
  },
  { id: "openpencil-remap-fonts", app: "openpencil", width: 1280, height: 800 },
  {
    id: "openpencil-simulate-colorblindness",
    app: "openpencil",
    width: 1280,
    height: 800,
  },
  {
    id: "openpencil-spacing-guides",
    app: "openpencil",
    width: 2880,
    height: 1880,
  },
  {
    id: "openpencil-stress-test-text",
    app: "openpencil",
    width: 1824,
    height: 1140,
  },
  {
    id: "openslide-agent-mentions",
    app: "openslide",
    width: 1920,
    height: 1200,
  },
  { id: "openslide-loop-slides", app: "openslide", width: 2880, height: 1800 },
  {
    id: "openslide-print-handouts",
    app: "openslide",
    width: 2880,
    height: 1800,
  },
  { id: "openslide-skip-slides", app: "openslide", width: 2400, height: 1500 },
  {
    id: "openslide-speaker-notes",
    app: "openslide",
    width: 2400,
    height: 1600,
  },
  { id: "pdfcraft-agent-mentions", app: "pdfcraft", width: 1600, height: 1000 },
  { id: "pdfcraft-find-blanks", app: "pdfcraft", width: 2560, height: 1600 },
  { id: "pdfcraft-find-duplicates", app: "pdfcraft", width: 1280, height: 800 },
  { id: "photocraft-layer-names", app: "photocraft", width: 1280, height: 800 },
  {
    id: "openpencil-copy-all-text",
    app: "openpencil",
    width: 1280,
    height: 800,
  },
  {
    id: "photocraft-separate-texture",
    app: "photocraft",
    width: 1536,
    height: 960,
  },
  {
    id: "squoosh-choose-background",
    app: "squoosh",
    width: 2880,
    height: 1800,
  },
  { id: "squoosh-crop-freely", app: "squoosh", width: 2880, height: 1800 },
  { id: "squoosh-limit-size", app: "squoosh", width: 2240, height: 1400 },
  { id: "squoosh-presets", app: "squoosh", width: 2240, height: 1480 },
  { id: "storybook-story-jump", app: "storybook", width: 1280, height: 800 },
  {
    id: "rustyfiles-compare-folders",
    app: "rustyfiles",
    width: 820,
    height: 330,
    openApp: true,
  },
  { id: "storybook-viewport-bar", app: "storybook", width: 2200, height: 1116 },
  { id: "univer-agent-mentions", app: "univer", width: 2320, height: 1652 },
  { id: "univer-compare-sheets", app: "univer", width: 2240, height: 1400 },
  { id: "univer-formula-auditor", app: "univer", width: 2400, height: 1500 },
  { id: "univer-match-names", app: "univer", width: 1280, height: 800 },
  { id: "univer-split-rows", app: "univer", width: 2240, height: 1400 },
  { id: "univer-unpivot-columns", app: "univer", width: 1280, height: 800 },
  { id: "zed-test-screenshot", app: "zed", width: 1280, height: 800 },
  {
    id: "zed-agent-tasks",
    app: "zed",
    width: 1600,
    height: 684,
    openApp: true,
  },
  { id: "zed-compare-syntax", app: "zed", width: 1280, height: 800 },
  { id: "zed-open-workspace", app: "zed", width: 1440, height: 900 },
  {
    id: "zen-agent-split-view",
    app: "zen",
    width: 1280,
    height: 800,
    openApp: true,
  },
  {
    id: "zen-ask-my-tabs",
    app: "zen",
    width: 1376,
    height: 860,
    openApp: true,
  },
  {
    id: "zen-link-scrolling",
    app: "zen",
    width: 1440,
    height: 900,
    openApp: true,
  },
  {
    id: "zen-smart-history",
    app: "zen",
    width: 1600,
    height: 1000,
    openApp: true,
  },
  {
    id: "zen-snooze-tabs",
    app: "zen",
    width: 1440,
    height: 900,
    openApp: true,
  },
  {
    id: "zen-tab-cleanup",
    app: "zen",
    width: 1440,
    height: 900,
    openApp: true,
  },
  {
    id: "zen-website-redesign",
    app: "zen",
    width: 1376,
    height: 860,
    openApp: true,
  },
  {
    id: "code-server-ask-selection",
    app: "code-server",
    width: 776,
    height: 485,
    openApp: true,
  },
  {
    id: "code-server-modern-workbench",
    app: "code-server",
    width: 1376,
    height: 860,
    openApp: true,
  },
  {
    id: "code-server-vertical-tabs",
    app: "code-server",
    width: 1600,
    height: 1000,
    openApp: true,
  },
  {
    id: "immich-library-shortcuts",
    app: "immich",
    width: 900,
    height: 562,
    openApp: true,
  },
  {
    id: "immich-selection-focus",
    app: "immich",
    width: 850,
    height: 531,
    openApp: true,
  },
  {
    id: "immich-thumbnail-privacy",
    app: "immich",
    width: 880,
    height: 550,
    openApp: true,
  },
  {
    id: "dbeaver-query-studio",
    app: "dbeaver",
    width: 1152,
    height: 720,
    openApp: true,
  },
  {
    id: "syncthing-sync-help",
    app: "syncthing",
    width: 768,
    height: 480,
    openApp: true,
  },
  { id: "appflowy-agent-mentions", app: "appflowy", width: 1680, height: 1200 },
  { id: "comfyui-compare-workflows", app: "comfyui", width: 1280, height: 800 },
  { id: "comfyui-trace-inputs", app: "comfyui", width: 1280, height: 800 },
  {
    id: "excalidraw-run-diagram",
    app: "excalidraw",
    width: 2560,
    height: 1520,
  },
  {
    id: "excalidraw-select-branch",
    app: "excalidraw",
    width: 2880,
    height: 1800,
  },
  {
    id: "excalidraw-tidy-diagram",
    app: "excalidraw",
    width: 2880,
    height: 1800,
  },
  {
    id: "gridcraft-compare-sheets",
    app: "gridcraft",
    width: 704,
    height: 440,
  },
  {
    id: "gridcraft-unpivot-columns",
    app: "gridcraft",
    width: 720,
    height: 450,
  },
  {
    id: "hyperframes-copy-chapters",
    app: "hyperframes",
    width: 2400,
    height: 1500,
  },
  {
    id: "mailspring-split-inbox",
    app: "mailspring",
    width: 1920,
    height: 1200,
  },
  { id: "memos-carry-unfinished", app: "memos", width: 1040, height: 650 },
  { id: "memos-split-headings", app: "memos", width: 1040, height: 650 },
  {
    id: "openpencil-export-sets",
    app: "openpencil",
    width: 512,
    height: 518,
  },
  {
    id: "super-productivity-quick-capture",
    app: "super-productivity",
    width: 2880,
    height: 1800,
  },
  {
    id: "univer-highlight-duplicates",
    app: "univer",
    width: 1920,
    height: 1200,
  },
  { id: "univer-quick-pivot", app: "univer", width: 1920, height: 1200 },
  { id: "zed-cursor-mode", app: "zed", width: 1280, height: 800 },
  { id: "syncthing-test-ignores", app: "syncthing", width: 1440, height: 900 },
  {
    id: "code-server-route-comments",
    app: "code-server",
    width: 1280,
    height: 800,
  },
  { id: "immich-compare-details", app: "immich", width: 1408, height: 880 },
  { id: "immich-rank-sharpness", app: "immich", width: 1408, height: 880 },
  { id: "posthog-pin-baseline", app: "posthog", width: 1600, height: 1000 },
  { id: "univer-keep-latest", app: "univer", width: 2880, height: 1800 },
  {
    id: "actual-budget-check-balances",
    app: "actual-budget",
    width: 2880,
    height: 1800,
  },
  {
    id: "actual-budget-find-repeats",
    app: "actual-budget",
    width: 2880,
    height: 1800,
  },
  { id: "clips-copy-chapters", app: "clips", width: 1184, height: 740 },
  { id: "clips-loop-selection", app: "clips", width: 1216, height: 760 },
  { id: "design-check-tap-zones", app: "design", width: 1056, height: 660 },
  { id: "design-stress-text", app: "design", width: 1472, height: 920 },
  { id: "drawdb-copy-join", app: "drawdb", width: 1280, height: 800 },
  { id: "drawdb-find-unindexed-keys", app: "drawdb", width: 1280, height: 800 },
  { id: "stackedit-paste-table", app: "stackedit", width: 2880, height: 1800 },
  {
    id: "stackedit-check-anchors",
    app: "stackedit",
    width: 2880,
    height: 1800,
  },
  { id: "mermaid-rename-node", app: "mermaid", width: 2880, height: 1800 },
  { id: "mermaid-number-edges", app: "mermaid", width: 2880, height: 1800 },
  {
    id: "plannotator-check-overlaps",
    app: "plannotator",
    width: 640,
    height: 400,
  },
  {
    id: "plannotator-check-anchors",
    app: "plannotator",
    width: 1144,
    height: 715,
  },
  {
    id: "open-webui-compare-answers",
    app: "open-webui",
    width: 880,
    height: 550,
  },
  {
    id: "open-webui-collect-code",
    app: "open-webui",
    width: 1088,
    height: 680,
  },
  {
    id: "svgedit-select-matching-paint",
    app: "svgedit",
    width: 2880,
    height: 1800,
  },
  { id: "svgedit-merge-shades", app: "svgedit", width: 2880, height: 1800 },
  { id: "graphviz-trace-branch", app: "graphviz", width: 2880, height: 1800 },
  { id: "graphviz-shortest-route", app: "graphviz", width: 2880, height: 1800 },
  { id: "jsoncrack-create-patch", app: "jsoncrack", width: 1280, height: 800 },
  { id: "jsoncrack-find-outliers", app: "jsoncrack", width: 1280, height: 800 },
  { id: "dbeaver-compare-results", app: "dbeaver", width: 1440, height: 900 },
  {
    id: "figcraft-check-tap-zones",
    app: "figcraft",
    width: 2880,
    height: 1800,
  },
  {
    id: "openpencil-preview-breakpoints",
    app: "openpencil",
    width: 1920,
    height: 1200,
  },
  {
    id: "openslide-speaker-teleprompter",
    app: "openslide",
    width: 2880,
    height: 1800,
  },
  {
    id: "hyperframes-zoom-clicks",
    app: "hyperframes",
    width: 2400,
    height: 1500,
  },
  {
    id: "pdfcraft-interleave-scans",
    app: "pdfcraft",
    width: 1472,
    height: 920,
  },
  { id: "pdfcraft-split-spreads", app: "pdfcraft", width: 1696, height: 1060 },
  { id: "jspaint-mirror-brush", app: "jspaint", width: 2880, height: 1800 },
  { id: "jspaint-tile-preview", app: "jspaint", width: 1920, height: 1200 },
  {
    id: "deckcraft-estimate-pacing",
    app: "deckcraft",
    width: 2376,
    height: 1462,
  },
  {
    id: "deckcraft-flag-overflow",
    app: "deckcraft",
    width: 2272,
    height: 1420,
  },
  { id: "wordcraft-find-repeats", app: "wordcraft", width: 2720, height: 1700 },
  {
    id: "wordcraft-check-acronyms",
    app: "wordcraft",
    width: 2720,
    height: 1700,
  },
  {
    id: "designcraft-size-cover",
    app: "designcraft",
    width: 2144,
    height: 1340,
  },
  {
    id: "designcraft-weigh-copies",
    app: "designcraft",
    width: 2144,
    height: 1340,
  },
  { id: "cadcraft-total-paths", app: "cadcraft", width: 2144, height: 1340 },
  { id: "cadcraft-group-circles", app: "cadcraft", width: 2144, height: 1340 },
  { id: "filmcraft-copy-chapters", app: "filmcraft", width: 992, height: 620 },
  { id: "filmcraft-zoom-clicks", app: "filmcraft", width: 2080, height: 1300 },
  {
    id: "soundcraft-select-alternates",
    app: "soundcraft",
    width: 1280,
    height: 800,
  },
  {
    id: "soundcraft-strum-chords",
    app: "soundcraft",
    width: 1056,
    height: 660,
  },
  {
    id: "materialcraft-find-dead-ends",
    app: "materialcraft",
    width: 2016,
    height: 1260,
  },
  {
    id: "materialcraft-trace-impact",
    app: "materialcraft",
    width: 2016,
    height: 1260,
  },
  {
    id: "effectcraft-find-gaps",
    app: "effectcraft",
    width: 2112,
    height: 1320,
  },
  {
    id: "effectcraft-find-busy-frames",
    app: "effectcraft",
    width: 2112,
    height: 1320,
  },
  {
    id: "notecraft-show-backlinks",
    app: "notecraft",
    width: 1280,
    height: 800,
  },
  {
    id: "notecraft-find-broken-links",
    app: "notecraft",
    width: 1280,
    height: 800,
  },
  { id: "mailcraft-split-inbox", app: "mailcraft", width: 2240, height: 1400 },
  {
    id: "mailcraft-check-audience",
    app: "mailcraft",
    width: 2240,
    height: 1400,
  },
  {
    id: "vectorcraft-compare-gaps",
    app: "vectorcraft",
    width: 2880,
    height: 1800,
  },
  {
    id: "vectorcraft-flag-fractional-edges",
    app: "vectorcraft",
    width: 2880,
    height: 1800,
  },
  {
    id: "lightcraft-focus-peaking",
    app: "lightcraft",
    width: 1280,
    height: 800,
  },
  {
    id: "lightcraft-blink-compare",
    app: "lightcraft",
    width: 1280,
    height: 800,
  },
  {
    id: "solidcraft-check-bed-fit",
    app: "solidcraft",
    width: 960,
    height: 600,
  },
  {
    id: "solidcraft-compare-blanks",
    app: "solidcraft",
    width: 960,
    height: 600,
  },
  {
    id: "texturecraft-check-seams",
    app: "texturecraft",
    width: 960,
    height: 600,
  },
  {
    id: "texturecraft-budget-maps",
    app: "texturecraft",
    width: 960,
    height: 600,
  },
  {
    id: "photocraft-check-fringes",
    app: "photocraft",
    width: 1600,
    height: 1000,
  },
  {
    id: "photocraft-keep-the-warp",
    app: "photocraft",
    width: 1600,
    height: 1000,
  },
  {
    id: "photocraft-smooth-brush",
    app: "photocraft",
    width: 1600,
    height: 1000,
  },
  {
    id: "posthog-rotate-dashboards",
    app: "posthog",
    width: 1920,
    height: 1200,
  },
  { id: "opendesign-comments", app: "opendesign", width: 1440, height: 1440 },
  {
    id: "opendesign-check-tap-targets",
    app: "opendesign",
    width: 1312,
    height: 820,
  },
  { id: "presenton-comments", app: "presenton", width: 1440, height: 1020 },
  {
    id: "presenton-flag-overflow",
    app: "presenton",
    width: 2880,
    height: 1800,
  },
  { id: "pireel-import-captions", app: "pireel", width: 2560, height: 1600 },
  { id: "pireel-correct-all", app: "pireel", width: 706, height: 652 },
  {
    id: "musescore-find-parallels",
    app: "musescore",
    width: 1600,
    height: 1000,
    openApp: true,
  },
  {
    id: "musescore-check-page-turns",
    app: "musescore",
    width: 1920,
    height: 960,
    openApp: true,
  },
  {
    id: "audacity-detect-plosives",
    app: "audacity",
    width: 3456,
    height: 2160,
    openApp: true,
  },
  {
    id: "audacity-tame-sibilance",
    app: "audacity",
    width: 1920,
    height: 960,
    openApp: true,
  },
] as const;
export type Mod = (typeof mods)[number];

export const isReleasedMod = (mod: Mod) =>
  isReleased(mod.id) && isReleased(mod.app);
/** False while every mod of an app waits for its release. */
export const offersMods = (appId: string) =>
  mods.some((mod) => mod.app === appId && isReleasedMod(mod));
export type ModAppId = Mod["app"];

// Replaced pictures keep their paths. The start of the file hash refreshes caches.
export const pictureRevisions: Record<string, string> = {
  "audacity-detect-plosives": "9ee3e362ff",
  "audacity-tame-sibilance": "73ad9d3980",
  "chrome-devtools-responsive-bar": "e5a57eac24",
  "deckcraft-estimate-pacing": "45db7bc406",
  "deckcraft-flag-overflow": "3f81a5e2ab",
  "excalidraw-code-window": "2b126e2582",
  "excalidraw-dark": "54384f867c",
  "excalidraw-export-grid": "10dedf9868",
  "excalidraw-highlight-words": "82b83dbe9c",
  "excalidraw-paste-table": "5ec2bb5eeb",
  "excalidraw-select-branch": "03fccef039",
  "excalidraw-slides": "12e18accae",
  "excalidraw-tidy-diagram": "a6ab39d893",
  "excalidraw-tidy-diagram-before": "b835285028",
  "figcraft-check-tap-zones": "19cca8bb2b",
  "figcraft-classic-tools": "b8749bea50",
  "figcraft-classic-tools-before": "e71921e8f0",
  "figcraft-compare-gaps": "10e6374f8d",
  "figcraft-simulate-colorblindness": "9c503d217a",
  "figcraft-simulate-colorblindness-before": "bda6d28962",
  "figcraft-stress-test-text": "d4b046e2ca",
  "filmcraft-zoom-clicks": "1900173228",
  "graphviz-shortest-route": "3edcc9c64f",
  "graphviz-trace-branch": "7d65edc257",
  "hyperframes-copy-chapters": "b03e8883d9",
  "hyperframes-linked-narration": "43edf933a8",
  "hyperframes-linked-narration-after": "f433b257c5",
  "hyperframes-zoom-clicks": "2e78ae8389",
  "jspaint-mirror-brush": "aa5f44a7a7",
  "jspaint-tile-preview": "8847d6c6ca",
  "mail-priority-inbox": "68e33e8f51",
  "mail-split-pane": "2b8bf469e3",
  "mailcraft-check-audience": "55138ccc9a",
  "mailcraft-split-inbox": "f5195da7dd",
  "mailcraft-split-inbox-detail": "71559e1d96",
  "mermaid-number-edges": "20d32fe235",
  "mermaid-rename-node": "e0632d44ee",
  "musescore-check-page-turns": "3eb62763dd",
  "opendaw-select-alternates": "ae9572e193",
  "opendaw-strip-silence": "409be65642",
  "openslide-loop-slides": "cec0c91b7b",
  "openslide-print-handouts": "b93e83da6b",
  "openslide-print-handouts-detail": "931acd1141",
  "openslide-speaker-teleprompter": "6ce9462039",
  "pdfcraft-find-blanks": "9b53f249a6",
  "pdfcraft-find-duplicates": "9e06c3f75c",
  "photocraft-layer-names": "edebaf6b77",
  "openpencil-copy-all-text": "f78f4e44f2",
  "pdfcraft-interleave-scans": "9c5edbf8a7",
  "pdfcraft-split-spreads": "ed4ba29f65",
  "pireel-import-captions": "d456ab5dc8",
  "soundcraft-select-alternates": "82c5a4f90a",
  "squoosh-choose-background": "acb10bcec8",
  "stackedit-check-anchors": "f7a121b7fb",
  "stackedit-paste-table": "8cb6250f3c",
  "storybook-viewport-bar": "bf2c880de5",
  "super-productivity-focus3": "2963374cc7",
  "super-productivity-quick-capture": "3a736056ff",
  "svgedit-merge-shades": "e4bef10ce9",
  "svgedit-select-matching-paint": "894589ae45",
  "univer-keep-latest": "840f7ff892",
  "univer-match-names-after": "ccc5f90f90",
  "univer-unpivot-columns-after": "2aee28be08",
  "vectorcraft-compare-gaps": "15c4840271",
  "vectorcraft-flag-fractional-edges": "41d151e55d",
  "wordcraft-check-acronyms": "15656729a3",
  "wordcraft-find-repeats": "ea407ac482",
};

export function modPicture(name: string) {
  const revision = pictureRevisions[name];
  return `/store-preview/mods/${name}.webp${revision ? "?v=" + revision : ""}`;
}

export function modImage(mod: Mod) {
  if (mod.id === "photocraft-darkroom")
    return "/store-preview/mods/photocraft-darkroom.webp?v=b9eda91446";
  if (mod.id === "photocraft-history-wipe")
    return "/store-preview/mods/photocraft-history-wipe.webp?v=3e33b6e4da";
  if (mod.id === "helio-custom-scale") return "/store-preview/apps/helio.webp";
  if (mod.id === "squoosh-batch-compression")
    return "/store-preview/mods/squoosh-batch-compression-detail.webp";
  if (
    mod.id === "mail-compose-dock" ||
    mod.id === "mail-unanswered-questions" ||
    mod.id === "calendar-conflict-preview"
  )
    return "/store-preview/mods/" + mod.id + "-2.webp";
  return "width" in mod ? modPicture(mod.id) : undefined;
}

/** The full-size still that goes with the mod's clip. */
export function modPoster(mod: Mod) {
  return modVideo(mod)?.alone?.poster ?? modImage(mod);
}

/** Cards and rows show an 800 pixel copy of that still. Export it again with the still. */
export function modCardPoster(mod: Mod) {
  return (
    modCardVideo(mod)?.alone?.poster.replace(".webp", "-800.webp") ??
    modImage(mod)
  );
}

export const illustratedMods = [
  "vscode-canvas",
  "vscode-live-component",
  "vscode-agent-workbench",
  "vscode-code-move",
  "vscode-pr-map",
  "vscode-peel-stack",
  "ghostty-tag-agent",
  "zed-test-screenshot",
  "photocraft-darkroom",
  "figcraft-explode-layers",
  "pdfcraft-find-blanks",
  "zed-open-workspace",
  "opendaw-strip-silence",
  "opencode-diff-bookmarks",
  "mailspring-palette",
  "mailspring-smart-followups",
  "mailspring-check-recipients",
  "zen-agent-split-view",
  "zen-ask-my-tabs",
  "zen-website-redesign",
  "zen-tab-cleanup",
  "zen-smart-history",
  "zen-snooze-tabs",
  "zen-link-scrolling",
  "brave-ask-my-tabs",
  "opendaw-select-alternates",
  "openpencil-agent-mentions",
  "openpencil-spacing-guides",
  "openpencil-remap-fonts",
  "openpencil-stress-test-text",
  "pdfcraft-agent-mentions",
  "openpencil-simulate-colorblindness",
  "openpencil-merge-shades",
  "univer-agent-mentions",
  "univer-compare-sheets",
  "univer-split-rows",
  "univer-formula-auditor",
  "univer-unpivot-columns",
  "univer-match-names",
  "openclaw-prompt-preflight",
  "openclaw-session-brief-export",
  "chrome-devtools-responsive-bar",
  "chrome-devtools-quick-ports",
  "figcraft-classic-tools",
  "figcraft-compare-gaps",
  "figcraft-stress-test-text",
  "excalidraw-tidy-diagram",
  "excalidraw-code-window",
  "simple-sidebar",
  "browser-element-picker",
  "photocraft-history-wipe",
  "mail-priority-inbox",
  "calendar-conflict-preview",
  "appflowy-agent-mentions",
  "cadcraft-group-circles",
  "cadcraft-total-paths",
  "comfyui-compare-workflows",
  "comfyui-trace-inputs",
  "deckcraft-estimate-pacing",
  "deckcraft-flag-overflow",
  "designcraft-size-cover",
  "designcraft-weigh-copies",
  "drawdb-copy-join",
  "drawdb-find-unindexed-keys",
  "effectcraft-find-busy-frames",
  "effectcraft-find-gaps",
  "figcraft-check-tap-zones",
  "filmcraft-copy-chapters",
  "filmcraft-zoom-clicks",
  "graphviz-shortest-route",
  "graphviz-trace-branch",
  "gridcraft-compare-sheets",
  "gridcraft-unpivot-columns",
  "hyperframes-copy-chapters",
  "hyperframes-zoom-clicks",
  "jsoncrack-create-patch",
  "jsoncrack-find-outliers",
  "jspaint-mirror-brush",
  "jspaint-tile-preview",
  "lightcraft-blink-compare",
  "lightcraft-focus-peaking",
  "mailcraft-check-audience",
  "mailcraft-split-inbox",
  "materialcraft-find-dead-ends",
  "materialcraft-trace-impact",
  "memos-carry-unfinished",
  "memos-split-headings",
  "mermaid-number-edges",
  "mermaid-rename-node",
  "notecraft-find-broken-links",
  "notecraft-show-backlinks",
  "open-webui-collect-code",
  "open-webui-compare-answers",
  "opendesign-check-tap-targets",
  "openpencil-export-sets",
  "openpencil-preview-breakpoints",
  "pdfcraft-interleave-scans",
  "pdfcraft-split-spreads",
  "photocraft-check-fringes",
  "photocraft-keep-the-warp",
  "photocraft-smooth-brush",
  "pireel-correct-all",
  "pireel-import-captions",
  "plannotator-check-anchors",
  "plannotator-check-overlaps",
  "posthog-pin-baseline",
  "posthog-rotate-dashboards",
  "presenton-flag-overflow",
  "solidcraft-check-bed-fit",
  "solidcraft-compare-blanks",
  "soundcraft-select-alternates",
  "soundcraft-strum-chords",
  "squoosh-batch-compression",
  "actual-budget-check-balances",
  "actual-budget-find-repeats",
  "stackedit-check-anchors",
  "stackedit-paste-table",
  "svgedit-merge-shades",
  "svgedit-select-matching-paint",
  "texturecraft-budget-maps",
  "texturecraft-check-seams",
  "univer-highlight-duplicates",
  "univer-keep-latest",
  "univer-quick-pivot",
  "vectorcraft-compare-gaps",
  "vectorcraft-flag-fractional-edges",
  "wordcraft-check-acronyms",
  "wordcraft-find-repeats",
  "rustyfiles-compare-folders",
  "lapce-review-changes",
  "helio-arpeggio-patterns",
  "compositor-compare-edits",
  "codeedit-review-changes",
  "super-productivity-quick-capture",
  "super-productivity-freshstart",
  "pdfcraft-find-duplicates",
  "photocraft-layer-names",
  "openpencil-copy-all-text",
].flatMap((id) => mods.find((mod) => mod.id === id) ?? []);

export const featuredMods = illustratedMods.filter(
  (mod) => isListed(mod.app) && canPromote(mod.app) && modImage(mod),
);

// Lead each shelf with a mod that makes sense without knowing the app's field.
export const everydayMods = [
  "excalidraw-tidy-diagram",
  "figcraft-classic-tools",
  "excalidraw-code-window",
  "simple-sidebar",
  "browser-element-picker",
  "zed-open-workspace",
  "pireel-correct-all",
  "opendaw-strip-silence",
  "pireel-import-captions",
  "univer-highlight-duplicates",
  "pdfcraft-find-blanks",
  "wordcraft-find-repeats",
  "univer-compare-sheets",
  "posthog-rotate-dashboards",
  "posthog-pin-baseline",
  "graphviz-shortest-route",
  "zen-snooze-tabs",
  "brave-ask-my-tabs",
  "zen-tab-cleanup",
  "mailcraft-split-inbox",
  "mailcraft-check-audience",
  "mailspring-smart-followups",
  "super-productivity-quick-capture",
  "super-productivity-freshstart",
].flatMap((id) => mods.find((mod) => mod.id === id) ?? []);

/** Leaves out the mods of retired apps, which have no page. */
export const publicMods = mods.filter((mod) => publicHost(mod.app));

// Apps that have at least one public mod, in catalog order.
export const modAppIds = [...new Set(publicMods.map((mod) => mod.app))];

export const modsForApp = (app: string) =>
  mods.filter((mod) => mod.app === app);

const groups = new Map([
  ...apps.map((app) => [app.id, groupForApp(app)] as const),
  ...unlistedHosts.map((host) => [host.id, host.group] as const),
]);
export const modsInGroup = (id: AppGroupId) =>
  publicMods.filter((mod) => groups.get(mod.app) === id);

export function modIcon(mod: Mod) {
  const id =
    mod.id === "figcraft-agent-mentions" ||
    mod.id === "photocraft-agent-mentions"
      ? "agent-mentions"
      : mod.id === "figcraft-original-tabs"
        ? "original-tabs"
        : mod.id;
  // Bump the Desktop artwork revision when replacing icons at the same paths.
  return `/store-preview/mods/icons/${id}.svg?v=7e0c4a20a2`;
}
