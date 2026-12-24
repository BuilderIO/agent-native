import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import { wordcraftReport } from "./guides/clips";
import type { App } from "./store-content";

/**
 * `poster` is the clip’s own first frame, with the clip’s shape, so nothing
 * jumps when it starts. The clip may have another shape than the listing
 * picture whose place it takes.
 */
export type AppClip = StoreClip & { poster: string; alt: string };

const clips: Record<string, AppClip> = {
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
  drawdb: {
    src: "/store-preview/apps/drawdb-clip.mp4?v=2c70572cf3",
    poster: "/store-preview/apps/drawdb-clip.webp?v=31a1274f72",
    width: 1280,
    height: 800,
    alt: "drawDB with a made-up botanic garden database of eleven linked tables. The plants table is dragged up between two others, its lines follow, and then it goes back.",
  },
  effectcraft: {
    src: "/store-preview/apps/effectcraft-clip.mp4?v=6ace62dbad",
    poster: "/store-preview/apps/effectcraft-clip.webp?v=66371f8029",
    width: 1280,
    height: 778,
    alt: "EffectCraft editor: dragging the playhead unbuilds the glowing rings and title to a half-built start, then builds them back to the finished title.",
  },
  excalidraw: {
    src: "/store-preview/apps/excalidraw-clip.mp4?v=9d0694b9b6",
    poster: "/store-preview/apps/excalidraw-clip.webp?v=cdcca68efa",
    width: 1280,
    height: 800,
    alt: "A launch plan in Excalidraw. The Build box is dragged to the right and back, and its arrows stay attached.",
  },
  filmcraft: {
    src: "/store-preview/apps/filmcraft-clip.mp4?v=306d3bedc7",
    poster: "/store-preview/apps/filmcraft-clip.png?v=aa783feb07",
    width: 1280,
    height: 800,
    alt: "FilmCraft editor: dragging the playhead turns the ocean sunset in the Program monitor into an aurora, then back to the sunset.",
  },
  hyperframes: {
    src: "/store-preview/apps/hyperframes-clip.mp4?v=82292a3368",
    poster: "/store-preview/apps/hyperframes-clip.webp?v=e45d350d90",
    width: 1280,
    height: 800,
    alt: "A film about Arctic Norway in HyperFrames. Dragging the playhead moves it from the title over a snowy river to a chart of daylight hours in Tromsø, then back to the title.",
  },
  lightcraft: {
    src: "/store-preview/apps/lightcraft-clip.mp4?v=de748f05ca",
    poster: "/store-preview/apps/lightcraft-clip.webp?v=a69272d8d9",
    width: 1280,
    height: 800,
    alt: "A dark photo of the Matterhorn in LightCraft gets brighter as the Exposure slider moves right, then returns to the start.",
  },
  pdfcraft: {
    src: "/store-preview/apps/pdfcraft-clip.mp4?v=61d74030f2",
    poster: "/store-preview/apps/pdfcraft-clip.webp?v=c4eaa7cd6e",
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
  solidcraft: {
    src: "/store-preview/apps/solidcraft-clip.mp4?v=4cb7f431c6",
    poster: "/store-preview/apps/solidcraft-clip.webp?v=a9c3225a85",
    width: 1280,
    height: 800,
    alt: "A gray plate with a raised cylinder and two holes in SolidCraft. Dragging turns the view about a third of the way around the part, then back to where it started.",
  },
  soundcraft: {
    src: "/store-preview/apps/soundcraft-clip.mp4?v=ce4bbe5ca6",
    poster: "/store-preview/apps/soundcraft-clip.webp?v=86caab4ff1",
    width: 1280,
    height: 744,
    alt: "SoundCraft audio editor with six waveform tracks playing; the playhead moves across the tracks and returns to the beginning. Cropped.",
  },
  squoosh: {
    src: "/store-preview/apps/squoosh-clip.mp4?v=5c92f30186",
    poster: "/store-preview/apps/squoosh-clip.webp?v=51c7c9d930",
    width: 1280,
    height: 800,
    alt: "A butterfly on green and pink leaves in Squoosh. The comparison line moves left to show the photo in eight colors, then right to show the original, and back to the middle.",
  },
  vectorcraft: {
    src: "/store-preview/apps/vectorcraft-clip.mp4?v=8b81ab9565",
    poster: "/store-preview/apps/vectorcraft-clip.webp?v=89019d21a9",
    width: 1280,
    height: 800,
    alt: "VectorCraft neon poster: the sun is dragged down behind the mountains, a sliver still showing at the lowest point, then dragged back to its starting place.",
  },
  wordcraft: wordcraftReport,
};

export function appClip(app: Pick<App, "id">): AppClip | undefined {
  return clips[app.id];
}
