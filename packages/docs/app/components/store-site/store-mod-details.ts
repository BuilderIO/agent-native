import enUS from "../../i18n/en-US";
import { storeApps } from "./store-content";
import { modImage, mods, type Mod } from "./store-mods-data";

type ModFrame = {
  screenshot: string;
  width: number;
  height: number;
};

export type ModArtwork = ModFrame & {
  listing?: { narrow: ModFrame; wide: ModFrame };
  // Use an original high-density capture when the editor frame has too few pixels.
  focus:
    | {
        before?: [number, number];
        after: [number, number];
        width: number;
        height: number;
      }
    | {
        closeUps: { before: string; after: string };
        width: number;
        height: number;
      };
};

export type ModComparisonDetail = ModArtwork & {
  key: keyof typeof enUS.store.modImages;
  workflow: string;
  before: string;
  discussion?: { url: string; key: keyof typeof workflows };
  theme: "light" | "dark";
  otherTheme?: { before: string; screenshot: string };
  verifiedInApp?: true;
};

// Use the public Store slug throughout, including the Desktop handoff.
const workflows = enUS.store.modDetail;
const details: Partial<
  Record<Mod["id"], Omit<ModComparisonDetail, "workflow">>
> = {
  "figcraft-classic-tools": {
    verifiedInApp: true,
    key: "figcraft",
    width: 1280,
    height: 800,
    focus: { before: [380, 653], after: [0, 38], width: 355, height: 147 },
    theme: "light",
    discussion: {
      url: "https://forum.figma.com/ask-the-community-7/restore-the-old-top-tool-bar-18803",
      key: "toolbarDiscussion",
    },
    before: "/store-preview/mods/figcraft-classic-tools-light-before.webp",
    screenshot: "/store-preview/mods/figcraft-classic-tools-light-after.webp",
    otherTheme: {
      before: "/store-preview/mods/figcraft-classic-tools-dark-before.webp",
      screenshot: "/store-preview/mods/figcraft-classic-tools-dark-after.webp",
    },
  },
  "pdfcraft-compare-ocr": {
    key: "pdfcraft",
    width: 1280,
    height: 800,
    focus: { after: [884, 93], width: 394, height: 520 },
    theme: "light",
    before: "/store-preview/mods/pdfcraft-compare-ocr-before.webp",
    screenshot: "/store-preview/mods/pdfcraft-compare-ocr.webp",
  },
  "hyperframes-linked-narration": {
    key: "hyperframes",
    width: 1440,
    height: 900,
    focus: {
      width: 1008,
      height: 654,
      closeUps: {
        before:
          "/store-preview/mods/hyperframes-linked-narration-cues-before.webp",
        after:
          "/store-preview/mods/hyperframes-linked-narration-cues-after.webp",
      },
    },
    theme: "light",
    before: "/store-preview/mods/hyperframes-linked-narration.webp",
    screenshot: "/store-preview/mods/hyperframes-linked-narration-after.webp",
  },
};

// A useful single capture can illustrate a card without qualifying for a separate page.
const cardArt: Partial<Record<Mod["id"], Omit<ModArtwork, "screenshot">>> = {
  "figcraft-classic-tools": {
    width: 1280,
    height: 800,
    focus: { after: [0, 38], width: 355, height: 147 },
  },
  "excalidraw-code-window": {
    width: 2720,
    height: 1588,
    focus: { after: [715, 520], width: 1290, height: 490 },
  },
  "super-productivity-focus3": {
    width: 2160,
    height: 1440,
    focus: { after: [468, 0], width: 1340, height: 640 },
  },
  "squoosh-batch-compression": {
    width: 1170,
    height: 942,
    focus: { after: [0, 0], width: 1170, height: 942 },
    listing: {
      narrow: {
        screenshot: "/store-preview/mods/squoosh-batch-compression-narrow.webp",
        width: 1170,
        height: 1716,
      },
      wide: {
        screenshot: "/store-preview/mods/squoosh-batch-compression-wide.webp",
        width: 2484,
        height: 1035,
      },
    },
  },
  "opencode-review": {
    width: 960,
    height: 600,
    focus: { after: [0, 0], width: 960, height: 390 },
  },
};

export function modArtwork(mod: Mod): ModArtwork | undefined {
  const art = cardArt[mod.id];
  const screenshot = modImage(mod);
  return art && screenshot ? { ...art, screenshot } : details[mod.id];
}

type GuideId = keyof typeof enUS.store.modGuides;
const discussions: Partial<Record<GuideId, string>> = {
  "appflowy-export-markdown":
    "https://github.com/AppFlowy-IO/AppFlowy/issues/3334",
  "dbeaver-copy-mermaid": "https://github.com/dbeaver/dbeaver/issues/36058",
  "excalidraw-highlight-words":
    "https://github.com/excalidraw/excalidraw/issues/5138",
  "excalidraw-paste-table":
    "https://github.com/excalidraw/excalidraw/issues/4847",
  "figcraft-merge-shades":
    "https://www.reddit.com/r/FigmaDesign/comments/1ov25yz",
  "figcraft-simulate-colorblindness":
    "https://www.reddit.com/r/FigmaDesign/comments/1awfgjv",
  "figcraft-stress-test-text":
    "https://www.reddit.com/r/UXDesign/comments/1tr5lti/how_do_you_actually_check_what_your_product_looks/",
  "ghostty-toggle-tabs": "https://github.com/ghostty-org/ghostty/issues/1844",
  "excalidraw-export-grid":
    "https://github.com/zsviczian/obsidian-excalidraw-plugin/issues/2900",
  "opendaw-strip-silence": "https://forum.ableton.com/viewtopic.php?t=247192",
  "openpencil-merge-shades":
    "https://www.reddit.com/r/FigmaDesign/comments/1ov25yz",
  "openpencil-remap-fonts":
    "https://www.reddit.com/r/FigmaDesign/comments/1q9epkh/how_to_replace_all_font_items_in_one_go_on/",
  "openpencil-simulate-colorblindness":
    "https://www.reddit.com/r/FigmaDesign/comments/1awfgjv",
  "openpencil-stress-test-text":
    "https://www.reddit.com/r/UXDesign/comments/1tr5lti/how_do_you_actually_check_what_your_product_looks/",
  "openslide-print-handouts":
    "https://www.reddit.com/r/powerpoint/comments/1jfqu12/printing_two_slides_with_area_for_notes/",
  "pdfcraft-find-blanks":
    "https://community.adobe.com/questions-9/delete-blank-pages-1315904",
  "photocraft-separate-texture":
    "https://community.adobe.com/questions-712/updated-frequency-separation-action-for-ps-2024-1163950",
  "univer-compare-sheets": "https://www.reddit.com/r/excel/comments/yd6xh5",
  "univer-match-names": "https://www.reddit.com/r/excel/comments/1i1fbw9",
  "univer-split-rows": "https://www.reddit.com/r/excel/comments/dn42xb",
  "univer-unpivot-columns": "https://www.reddit.com/r/excel/comments/1128n8p",
  "zed-compare-syntax": "https://github.com/zed-industries/zed/issues/9721",
  "zed-open-workspace": "https://github.com/zed-industries/zed/issues/9459",
  "zen-snooze-tabs":
    "https://www.reddit.com/r/zen_browser/comments/1ybvnck/i_made_a_tab_snooze_mod_for_zen_built_with_ai/",
};

const sisterMods: [GuideId, GuideId][] = [
  ["figcraft-compare-gaps", "openpencil-spacing-guides"],
  ["figcraft-merge-shades", "openpencil-merge-shades"],
  ["figcraft-simulate-colorblindness", "openpencil-simulate-colorblindness"],
  ["figcraft-stress-test-text", "openpencil-stress-test-text"],
];

function isGuide(id: Mod["id"]): id is GuideId {
  return Object.hasOwn(enUS.store.modGuides, id);
}

const comparisons: Partial<
  Record<
    GuideId,
    {
      step: "before" | "after";
      width: number;
      height: number;
      verifiedInApp?: true;
    }
  >
> = {
  "excalidraw-tidy-diagram": {
    step: "before",
    width: 2880,
    height: 1800,
    verifiedInApp: true,
  },
  "squoosh-limit-size": {
    step: "after",
    width: 2880,
    height: 1800,
    verifiedInApp: true,
  },
  // The menu and live preview still need verification in a released Desktop build.
  "svgedit-merge-shades": {
    step: "after",
    width: 2560,
    height: 1600,
  },
  "figcraft-simulate-colorblindness": {
    step: "before",
    width: 1728,
    height: 1080,
    verifiedInApp: true,
  },
  "openpencil-simulate-colorblindness": {
    step: "after",
    width: 1280,
    height: 800,
    verifiedInApp: true,
  },
  "ghostty-toggle-tabs": {
    step: "after",
    width: 2560,
    height: 1600,
    verifiedInApp: true,
  },
  "univer-match-names": {
    step: "after",
    width: 1440,
    height: 900,
    verifiedInApp: true,
  },
  "univer-unpivot-columns": {
    step: "after",
    width: 1440,
    height: 900,
    verifiedInApp: true,
  },
};

const detailSizes: Partial<Record<GuideId, [number, number]>> = {
  "appflowy-export-markdown": [1920, 1200],
  "dbeaver-copy-mermaid": [1440, 900],
  "excalidraw-paste-table": [2048, 1280],
  "opendaw-strip-silence": [2880, 1800],
  "openpencil-merge-shades": [1280, 800],
  "openslide-print-handouts": [2240, 1400],
  "pdfcraft-find-blanks": [2560, 1600],
  "photocraft-separate-texture": [2560, 1600],
  "univer-formula-auditor": [2400, 1500],
  "zed-compare-syntax": [1280, 800],
  "code-server-vertical-tabs": [2880, 1800],
};

// Keep full guest captures separate from the cropped catalog artwork.
const guideFrames: Partial<Record<GuideId, ModFrame>> = {
  "squoosh-limit-size": {
    screenshot: "/store-preview/mods/squoosh-limit-size-before.webp",
    width: 2880,
    height: 1800,
  },
  "excalidraw-tidy-diagram": {
    screenshot: "/store-preview/mods/excalidraw-tidy-diagram-result.webp",
    width: 2880,
    height: 1800,
  },
  "svgedit-merge-shades": {
    screenshot: "/store-preview/mods/svgedit-merge-shades-dialog.webp",
    width: 2560,
    height: 1600,
  },
};

function workflowGuide(mod: Mod, copy: typeof enUS.store) {
  const id = mod.id;
  if (!isGuide(id) || !("width" in mod)) return;
  const screenshot = modImage(mod);
  if (!screenshot) return;
  const guide = copy.modGuides[id];
  const size = detailSizes[id];
  const comparison = comparisons[id];
  const original = guideFrames[id] ?? {
    screenshot,
    width: mod.width,
    height: mod.height,
  };
  const extra = comparison && {
    screenshot: `/store-preview/mods/${id}-${comparison.step}.webp`,
    width: comparison.width,
    height: comparison.height,
  };
  const before =
    comparison?.step === "before" ? extra : comparison ? original : undefined;
  const url = discussions[id];
  const pair = sisterMods.find((ids) => ids.includes(id));
  const sister = pair?.find((other) => other !== id);
  return {
    id,
    ...(extra && comparison.step === "after" ? extra : original),
    before:
      before && "beforeAlt" in guide
        ? { ...before, alt: guide.beforeAlt }
        : undefined,
    verifiedInApp: comparison?.verifiedInApp,
    secondary:
      size && "detailAlt" in guide
        ? {
            screenshot: `/store-preview/mods/${id}-detail.webp`,
            width: size[0],
            height: size[1],
            alt: guide.detailAlt,
          }
        : undefined,
    task: guide.task,
    alt: guide.alt,
    workflow: guide.workflow,
    discussion: url && "link" in guide ? { url, label: guide.link } : undefined,
    sister: sister && mods.find((entry) => entry.id === sister),
  };
}

export function modDetail(mod: Mod, copy = enUS.store) {
  const detail = details[mod.id];
  if (!detail) return workflowGuide(mod, copy);
  return {
    ...detail,
    workflow: copy.modDetail[detail.key],
  };
}

export function hasModDetail(mod: Mod) {
  return !!modDetail(mod);
}

export function hasPublicModPage(mod: Mod) {
  return hasModDetail(mod) && storeApps.some((app) => app.id === mod.app);
}

export function isModIndexable(mod: Mod) {
  if (!storeApps.some((app) => app.id === mod.app)) return false;
  const detail = modDetail(mod);
  if (
    !detail?.workflow.trim() ||
    !detail.screenshot ||
    !detail.width ||
    !detail.height
  )
    return false;
  if ("id" in detail) {
    if (!detail.alt.trim() || !detail.task.trim()) return false;
    if (!comparisons[detail.id]) return true;
    return (
      detail.verifiedInApp === true &&
      !!detail.before?.alt.trim() &&
      detail.before.screenshot !== detail.screenshot
    );
  }
  return (
    detail.verifiedInApp === true &&
    !!detail.before &&
    detail.before !== detail.screenshot
  );
}
