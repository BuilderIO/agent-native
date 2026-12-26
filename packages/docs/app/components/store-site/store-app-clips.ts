import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import {
  actualBudgetRegister,
  cadcraftMenu,
  marimoGarden,
  materialcraftAtomic,
  mermaidTickets,
  pixeloramaHeart,
  storybookThemes,
  audacityPlay,
  braveScroll,
  codeServerEdit,
  designcraftMagazine,
  effectcraftIntro,
  excalidrawPlan,
  ghosttySplit,
  markmapTree,
  memosExplore,
  musescorePlay,
  notecraftDrag,
  opencutTimeline,
  opendawPlay,
  openpencilCard,
  openslideDeck,
  plannotatorComment,
  graphvizEdit,
  gridcraftEdit,
  hyperframesFilm,
  readestReader,
  solidcraftPlate,
  stackeditNotes,
  squooshColors,
  superProductivityTasks,
  syncthingFolder,
  t3Compose,
  wordcraftReport,
  zedEdit,
  zenScroll,
} from "./guides/clips";
import type { AppGuide, GuideWindow } from "./guides/types";
import type { App } from "./store-content";

/**
 * `poster` is the clip’s own first frame, with the clip’s shape, so nothing
 * jumps when it starts. The clip may have another shape than the listing
 * picture whose place it takes.
 */
export type AppClip = StoreClip & { poster: string; alt: string };

const clips: Record<string, AppClip> = {
  "actual-budget": actualBudgetRegister,
  audacity: audacityPlay,
  brave: braveScroll,
  "code-server": codeServerEdit,
  compositor: {
    src: "/store-preview/apps/compositor-clip.mp4?v=13c3516f56",
    poster: "/store-preview/apps/compositor-clip.webp?v=447c8645c4",
    width: 1280,
    height: 800,
    alt: "Compositor with a photo of Heceta Head Lighthouse. The rectangle in the small Navigator is dragged to the right, and the view moves from the lighthouse to a red-roofed house, then back to the lighthouse.",
  },
  deckcraft: {
    src: "/store-preview/apps/deckcraft-clip.mp4?v=5935673234",
    poster: "/store-preview/apps/deckcraft-clip.webp?v=d690a2e8b6",
    width: 1280,
    height: 800,
    alt: "A travel slideshow in DeckCraft. The Point Montara slide is dragged from second to third place in the slide list, then back to second.",
  },
  designcraft: designcraftMagazine,
  drawdb: {
    src: "/store-preview/apps/drawdb-clip.mp4?v=2c70572cf3",
    poster: "/store-preview/apps/drawdb-clip.webp?v=31a1274f72",
    width: 1280,
    height: 800,
    alt: "drawDB with a made-up botanic garden database of eleven linked tables. The plants table is dragged up between two others, its lines follow, and then it goes back.",
  },
  effectcraft: effectcraftIntro,
  excalidraw: excalidrawPlan,
  ghostty: ghosttySplit,
  markmap: markmapTree,
  memos: memosExplore,
  musescore: musescorePlay,
  notecraft: notecraftDrag,
  opencut: opencutTimeline,
  opendaw: opendawPlay,
  openpencil: openpencilCard,
  openslide: openslideDeck,
  plannotator: plannotatorComment,
  figcraft: {
    src: "/store-preview/apps/figcraft-clip.mp4?v=77284aa45a",
    poster: "/store-preview/apps/figcraft-clip.webp?v=3620f4ec49",
    width: 1280,
    height: 800,
    alt: "FigCraft with a travel page called Where to next? and four photo cards: Desert, Coast, Garden and City. The pointer drags the Desert card to third place, the other cards move over, and then it goes back.",
  },
  texturecraft: {
    src: "/store-preview/apps/texturecraft-clip.mp4?v=fdb1eb8f51",
    poster: "/store-preview/apps/texturecraft-clip.webp?v=7266106f8c",
    width: 1280,
    height: 800,
    alt: "TextureCraft viewport orbiting a red brick vase, then a material slider shrinking the brick scale, holding, then undoing back to the start.",
  },
  mailcraft: {
    src: "/store-preview/apps/mailcraft-clip.mp4?v=5c479eebd9",
    poster: "/store-preview/apps/mailcraft-clip.webp?v=79ace0d8e9",
    width: 1280,
    height: 800,
    alt: "MailCraft inbox with Maya Okafor’s Homepage mockups message already open, a typed reply held on screen, then discarding back to the open message.",
  },
  filmcraft: {
    src: "/store-preview/apps/filmcraft-clip.mp4?v=306d3bedc7",
    poster: "/store-preview/apps/filmcraft-clip.png?v=aa783feb07",
    width: 1280,
    height: 800,
    alt: "FilmCraft editor: dragging the playhead turns the ocean sunset in the Program monitor into an aurora, then back to the sunset.",
  },
  graphviz: graphvizEdit,
  gridcraft: gridcraftEdit,
  hyperframes: hyperframesFilm,
  lightcraft: {
    src: "/store-preview/apps/lightcraft-clip.mp4?v=de748f05ca",
    poster: "/store-preview/apps/lightcraft-clip.webp?v=a69272d8d9",
    width: 1280,
    height: 800,
    alt: "A dark photo of the Matterhorn in LightCraft gets brighter as the Exposure slider moves right, then returns to the start.",
  },
  pdfcraft: {
    src: "/store-preview/apps/pdfcraft-clip.mp4?v=c9960d6350",
    poster: "/store-preview/apps/pdfcraft-clip.webp?v=ad9d000c7b",
    width: 1280,
    height: 800,
    alt: "PdfCraft's Organize pages view with six photo pages. The Point Montara page is dragged from second to third place, then back to second.",
  },
  photocraft: {
    src: "/store-preview/apps/photocraft-clip.mp4?v=5fc14d4f3d",
    poster: "/store-preview/apps/photocraft-clip.webp?v=9bf1ee51f7",
    width: 1280,
    height: 800,
    alt: "Hokusai's great wave print in PhotoCraft. Dragging a point on the curve makes the print lighter, then darker, then it returns to the start.",
  },
  pireel: {
    src: "/store-preview/apps/pireel-clip.mp4?v=b1785009a4",
    poster: "/store-preview/apps/pireel-clip.webp?v=3f7f86061a",
    width: 1280,
    height: 800,
    alt: "A made-up “Harbor mornings” title in Pireel. Typing “Harbor evenings” in the Content box changes the title in the preview and on the timeline, then it’s changed back to “Harbor mornings”.",
  },
  readest: readestReader,
  solidcraft: solidcraftPlate,
  soundcraft: {
    src: "/store-preview/apps/soundcraft-clip.mp4?v=ce4bbe5ca6",
    poster: "/store-preview/apps/soundcraft-clip.webp?v=86caab4ff1",
    width: 1280,
    height: 744,
    alt: "SoundCraft audio editor with six waveform tracks playing; the playhead moves across the tracks and returns to the beginning. Cropped.",
  },
  squoosh: squooshColors,
  "super-productivity": superProductivityTasks,
  stackedit: stackeditNotes,
  vectorcraft: {
    src: "/store-preview/apps/vectorcraft-clip.mp4?v=8b81ab9565",
    poster: "/store-preview/apps/vectorcraft-clip.webp?v=89019d21a9",
    width: 1280,
    height: 800,
    alt: "VectorCraft neon poster: the sun is dragged down behind the mountains, a sliver still showing at the lowest point, then dragged back to its starting place.",
  },
  jsoncrack: {
    src: "/store-preview/apps/jsoncrack-clip.mp4?v=bd7d3073d7",
    poster: "/store-preview/apps/jsoncrack-clip.webp?v=83d77a4af3",
    width: 1280,
    height: 800,
    alt: "JSON Crack editor showing the sample fruits JSON on the left and its node graph on the right. The graph pans smoothly to the right and back to the starting view.",
  },
  opendesign: {
    src: "/store-preview/apps/opendesign-clip.mp4?v=b2b0215162",
    poster: "/store-preview/apps/opendesign-clip.webp?v=ff17aec567",
    width: 1280,
    height: 800,
    alt: "A Sonoran Studio hero page in OpenDesign with the Hero inspector open. The hero photo slides down and right behind the text, then back.",
  },
  svgedit: {
    src: "/store-preview/apps/svgedit-clip.mp4?v=342675d95f",
    poster: "/store-preview/apps/svgedit-clip.webp?v=83c3f16210",
    width: 1280,
    height: 800,
    alt: "A made-up drawing of a sailboat in SVG-Edit. The yellow sun is selected and turned orange, and Save SVG is chosen from the main menu. Then undo makes the sun yellow again.",
  },
  univer: {
    src: "/store-preview/mods/univer-split-rows.mp4?v=b61c3b32d5",
    poster: "/store-preview/apps/univer-clip.webp?v=16afe460c4",
    width: 1280,
    height: 800,
    alt: "Univer Sheets with comma-separated guest lists in one column. Six of the seven lists are selected, and Split rows puts each of those guests on their own row in a new sheet. Then Sheet1 comes back.",
  },
  syncthing: syncthingFolder,
  t3: t3Compose,
  wordcraft: wordcraftReport,
  zed: zedEdit,
  zen: zenScroll,
  materialcraft: materialcraftAtomic,
  mermaid: mermaidTickets,
  storybook: storybookThemes,
  marimo: marimoGarden,
  pixelorama: pixeloramaHeart,
  cadcraft: cadcraftMenu,
};

export function appClip(app: Pick<App, "id">): AppClip | undefined {
  return clips[app.id];
}

/** What a review opens with: its window, or the first frame of the app’s clip. */
export function openingWindow(
  review: Pick<AppGuide, "id" | "window" | "opensWithClip">,
): GuideWindow | undefined {
  const clip = review.opensWithClip ? appClip(review) : undefined;
  if (review.window || !clip) return review.window;
  const { poster, width, height, alt } = clip;
  return { src: poster, width, height, alt };
}
