import type { ReviewQuote } from "../types";
import { appflowyHighlights } from "./appflowy";
import { audacityHighlights } from "./audacity";
import { braveHighlights } from "./brave";
import { cadcraftHighlights } from "./cadcraft";
import { vsCodeOssHighlights } from "./code-server";
import { comfyuiHighlights } from "./comfyui";
import { compositorHighlights } from "./compositor";
import { dbeaverHighlights } from "./dbeaver";
import { deckcraftHighlights } from "./deckcraft";
import { designcraftHighlights } from "./designcraft";
import { drawdbHighlights } from "./drawdb";
import { effectcraftHighlights } from "./effectcraft";
import { excalidrawHighlights } from "./excalidraw";
import { figcraftHighlights } from "./figcraft";
import { filmcraftHighlights } from "./filmcraft";
import { ghosttyHighlights } from "./ghostty";
import { graphvizHighlights } from "./graphviz";
import { gridcraftHighlights } from "./gridcraft";
import { helioHighlights } from "./helio";
import { hyperframesHighlights } from "./hyperframes";
import { immichHighlights } from "./immich";
import { kdenliveHighlights } from "./kdenlive";
import { lightcraftHighlights } from "./lightcraft";
import { mailcraftHighlights } from "./mailcraft";
import { memosHighlights } from "./memos";
import { mermaidHighlights } from "./mermaid";
import { musescoreHighlights } from "./musescore";
import { notecraftHighlights } from "./notecraft";
import { openWebuiHighlights } from "./open-webui";
import { openclawHighlights } from "./openclaw";
import { opencodeHighlights } from "./opencode";
import { opendawHighlights } from "./opendaw";
import { openpencilHighlights } from "./openpencil";
import { pdfcraftHighlights } from "./pdfcraft";
import { photocraftHighlights } from "./photocraft";
import { posthogHighlights } from "./posthog";
import { rustyfilesHighlights } from "./rustyfiles";
import { shotcutHighlights } from "./shotcut";
import { solidcraftHighlights } from "./solidcraft";
import { soundcraftHighlights } from "./soundcraft";
import { squooshHighlights } from "./squoosh";
import { stackeditHighlights } from "./stackedit";
import { superProductivityHighlights } from "./super-productivity";
import { svgEditHighlights } from "./svgedit";
import { syncthingHighlights } from "./syncthing";
import { t3CodeHighlights } from "./t3";
import { univerHighlights } from "./univer";
import { vectorcraftHighlights } from "./vectorcraft";
import { wordcraftHighlights } from "./wordcraft";
import { zedHighlights } from "./zed";
import { zenHighlights } from "./zen";

const highlights: Partial<Record<string, ReviewQuote[]>> = {
  appflowy: appflowyHighlights,
  audacity: audacityHighlights,
  brave: braveHighlights,
  cadcraft: cadcraftHighlights,
  "code-server": vsCodeOssHighlights,
  comfyui: comfyuiHighlights,
  compositor: compositorHighlights,
  dbeaver: dbeaverHighlights,
  deckcraft: deckcraftHighlights,
  designcraft: designcraftHighlights,
  drawdb: drawdbHighlights,
  effectcraft: effectcraftHighlights,
  excalidraw: excalidrawHighlights,
  figcraft: figcraftHighlights,
  filmcraft: filmcraftHighlights,
  ghostty: ghosttyHighlights,
  graphviz: graphvizHighlights,
  gridcraft: gridcraftHighlights,
  helio: helioHighlights,
  hyperframes: hyperframesHighlights,
  immich: immichHighlights,
  kdenlive: kdenliveHighlights,
  lightcraft: lightcraftHighlights,
  mailcraft: mailcraftHighlights,
  memos: memosHighlights,
  mermaid: mermaidHighlights,
  musescore: musescoreHighlights,
  notecraft: notecraftHighlights,
  "open-webui": openWebuiHighlights,
  openclaw: openclawHighlights,
  opencode: opencodeHighlights,
  opendaw: opendawHighlights,
  openpencil: openpencilHighlights,
  pdfcraft: pdfcraftHighlights,
  photocraft: photocraftHighlights,
  posthog: posthogHighlights,
  rustyfiles: rustyfilesHighlights,
  shotcut: shotcutHighlights,
  solidcraft: solidcraftHighlights,
  soundcraft: soundcraftHighlights,
  squoosh: squooshHighlights,
  stackedit: stackeditHighlights,
  "super-productivity": superProductivityHighlights,
  svgedit: svgEditHighlights,
  syncthing: syncthingHighlights,
  t3: t3CodeHighlights,
  univer: univerHighlights,
  vectorcraft: vectorcraftHighlights,
  wordcraft: wordcraftHighlights,
  zed: zedHighlights,
  zen: zenHighlights,
};

/** An app’s quotes, or none unless there’s both a good one and a bad one. */
export function highlightsFor(id: string): ReviewQuote[] {
  const quotes = highlights[id] ?? [];
  const has = (side: ReviewQuote["kind"]) =>
    quotes.some(({ kind }) => kind === side);
  return has("good") && has("bad") ? quotes : [];
}
