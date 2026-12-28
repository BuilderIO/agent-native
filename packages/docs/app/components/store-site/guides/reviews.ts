import { appflowy } from "./apps/appflowy";
import { audacity } from "./apps/audacity";
import { brave } from "./apps/brave";
import { cadcraft } from "./apps/cadcraft";
import { calendar } from "./apps/calendar";
import { clips } from "./apps/clips";
import { codeServer } from "./apps/code-server";
import { comfyui } from "./apps/comfyui";
import { compositor } from "./apps/compositor";
import { concat } from "./apps/concat";
import { dbeaver } from "./apps/dbeaver";
import { deckcraft } from "./apps/deckcraft";
import { designcraft } from "./apps/designcraft";
import { drawdb } from "./apps/drawdb";
import { effectcraft } from "./apps/effectcraft";
import { excalidraw } from "./apps/excalidraw";
import { figcraft } from "./apps/figcraft";
import { filmcraft } from "./apps/filmcraft";
import { freecad } from "./apps/freecad";
import { ghostty } from "./apps/ghostty";
import { graphviz } from "./apps/graphviz";
import { gridcraft } from "./apps/gridcraft";
import { helio } from "./apps/helio";
import { hyperframes } from "./apps/hyperframes";
import { immich } from "./apps/immich";
import { kdenlive } from "./apps/kdenlive";
import { librecad } from "./apps/librecad";
import { lightcraft } from "./apps/lightcraft";
import { mail } from "./apps/mail";
import { mailcraft } from "./apps/mailcraft";
import { marktext } from "./apps/marktext";
import { materialcraft } from "./apps/materialcraft";
import { memos } from "./apps/memos";
import { mermaid } from "./apps/mermaid";
import { musescore } from "./apps/musescore";
import { notecraft } from "./apps/notecraft";
import { onlyoffice } from "./apps/onlyoffice";
import { openWebui } from "./apps/open-webui";
import { openclaw } from "./apps/openclaw";
import { opencode } from "./apps/opencode";
import { opendaw } from "./apps/opendaw";
import { openpencil } from "./apps/openpencil";
import { openslide } from "./apps/openslide";
import { pdfcraft } from "./apps/pdfcraft";
import { photocraft } from "./apps/photocraft";
import { posthog } from "./apps/posthog";
import { qcad } from "./apps/qcad";
import { rustyfiles } from "./apps/rustyfiles";
import { shotcut } from "./apps/shotcut";
import { solidcraft } from "./apps/solidcraft";
import { soundcraft } from "./apps/soundcraft";
import { squoosh } from "./apps/squoosh";
import { stackedit } from "./apps/stackedit";
import { superProductivity } from "./apps/super-productivity";
import { svgedit } from "./apps/svgedit";
import { syncthing } from "./apps/syncthing";
import { t3 } from "./apps/t3";
import { texturecraft } from "./apps/texturecraft";
import { univer } from "./apps/univer";
import { vectorcraft } from "./apps/vectorcraft";
import { vikunja } from "./apps/vikunja";
import { wordcraft } from "./apps/wordcraft";
import { zed } from "./apps/zed";
import { zen } from "./apps/zen";
import { zettlr } from "./apps/zettlr";
import type { AppGuide } from "./types";

/** App reviews, in listing order. */
export const reviews: AppGuide[] = [
  photocraft,
  compositor,
  designcraft,
  immich,
  lightcraft,
  squoosh,
  svgedit,
  vectorcraft,
  openclaw,
  openWebui,
  t3,
  opencode,
  codeServer,
  zed,
  ghostty,
  dbeaver,
  drawdb,
  excalidraw,
  graphviz,
  mermaid,
  appflowy,
  memos,
  notecraft,
  superProductivity,
  vikunja,
  stackedit,
  marktext,
  zettlr,
  deckcraft,
  onlyoffice,
  openslide,
  pdfcraft,
  posthog,
  wordcraft,
  brave,
  comfyui,
  figcraft,
  openpencil,
  rustyfiles,
  syncthing,
  zen,
  gridcraft,
  univer,
  mail,
  calendar,
  mailcraft,
  clips,
  opendaw,
  helio,
  audacity,
  soundcraft,
  materialcraft,
  kdenlive,
  shotcut,
  effectcraft,
  hyperframes,
  musescore,
  cadcraft,
  solidcraft,
  texturecraft,
  freecad,
  qcad,
  librecad,
  filmcraft,
  concat,
];

export function reviewFor(id: string | undefined) {
  return reviews.find((review) => review.id === id);
}
