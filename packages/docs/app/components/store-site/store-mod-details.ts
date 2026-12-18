import enUS from "../../i18n/en-US";
import { modImage, type Mod } from "./store-mods-data";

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

type ModDetail = ModArtwork & {
  key: keyof typeof enUS.store.modImages;
  workflow: string;
  before: string;
  alternative?: string;
  discussion?: { url: string; key: keyof typeof workflows };
  theme: "light" | "dark";
  otherTheme?: { before: string; screenshot: string };
  verifiedInApp?: true;
};

// Use the public Store slug throughout, including the Desktop handoff.
const workflows = enUS.store.modDetail;
const details: Partial<Record<Mod["id"], Omit<ModDetail, "workflow">>> = {
  "figcraft-classic-tools": {
    key: "figcraft",
    width: 1280,
    height: 800,
    focus: { before: [380, 653], after: [0, 38], width: 355, height: 147 },
    theme: "light",
    alternative: "Figma",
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
    width: 1440,
    height: 900,
    focus: { before: [582, 444], after: [1047, 82], width: 333, height: 142 },
    theme: "light",
    alternative: "Adobe Acrobat",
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
    width: 2880,
    height: 1800,
    focus: { after: [810, 224], width: 826, height: 452 },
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
    width: 2400,
    height: 600,
    focus: { after: [1515, 0], width: 885, height: 401 },
  },
};

export function modArtwork(mod: Mod): ModArtwork | undefined {
  const art = cardArt[mod.id];
  const screenshot = modImage(mod);
  return art && screenshot ? { ...art, screenshot } : details[mod.id];
}

export function modDetail(mod: Mod): ModDetail | undefined {
  const detail = details[mod.id];
  if (!detail) return;
  return {
    ...detail,
    workflow: workflows[detail.key],
  };
}

export function hasModDetail(mod: Mod) {
  return !!modDetail(mod);
}

// Component captures can illustrate a workflow. Indexing also needs in-app verification.
export function isModIndexable(mod: Mod) {
  const detail = modDetail(mod);
  return (
    !!detail?.verifiedInApp &&
    !!detail.otherTheme &&
    new Set([
      detail.before,
      detail.screenshot,
      detail.otherTheme.before,
      detail.otherTheme.screenshot,
    ]).size === 4
  );
}
