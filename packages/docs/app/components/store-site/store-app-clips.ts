import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import type { App } from "./store-content";

/**
 * `poster` is the clip’s own first frame, with the clip’s shape, so nothing
 * jumps when it starts. The clip may have another shape than the listing
 * picture whose place it takes.
 */
export type AppClip = StoreClip & { poster: string; alt: string };

const clips: Record<string, AppClip> = {
  deckcraft: {
    src: "/store-preview/apps/deckcraft-clip.mp4?v=5935673234",
    poster: "/store-preview/apps/deckcraft-clip.webp?v=d690a2e8b6",
    width: 1280,
    height: 800,
    alt: "A travel slideshow in DeckCraft. The Point Montara slide is dragged from second to third place in the slide list, then back to second.",
  },
  designcraft: {
    src: "/store-preview/apps/designcraft-clip.mp4?v=ff0fc822d4",
    poster: "/store-preview/apps/designcraft-clip.png?v=81be3b2cbe",
    width: 1280,
    height: 800,
    alt: "DesignCraft page-layout editor showing a Coastal light article beside a lighthouse photograph; the headline changes from dark ink to clay red and back.",
  },
  effectcraft: {
    src: "/store-preview/apps/effectcraft-clip.mp4?v=6ace62dbad",
    poster: "/store-preview/apps/effectcraft-clip.webp?v=66371f8029",
    width: 1280,
    height: 778,
    alt: "EffectCraft editor: dragging the playhead unbuilds the glowing rings and title to a half-built start, then builds them back to the finished title.",
  },
  excalidraw: {
    src: "/store-preview/apps/excalidraw-clip.mp4?v=41766f181f",
    poster: "/store-preview/apps/excalidraw-clip.webp?v=6c74816a35",
    width: 1280,
    height: 800,
    alt: "A launch plan in Excalidraw. The Build box is dragged to the right and back, and its arrows stay attached.",
  },
  figcraft: {
    src: "/store-preview/apps/figcraft-clip.mp4?v=86d64b0e79",
    poster: "/store-preview/apps/figcraft-clip.webp?v=718bf31e85",
    width: 1440,
    height: 900,
    alt: "Three phone screens of a hiking app side by side in FigCraft. The middle one changes from light to dark, then back.",
  },
  filmcraft: {
    src: "/store-preview/apps/filmcraft-clip.mp4?v=306d3bedc7",
    poster: "/store-preview/apps/filmcraft-clip.png?v=aa783feb07",
    width: 1280,
    height: 800,
    alt: "FilmCraft editor: dragging the playhead turns the ocean sunset in the Program monitor into an aurora, then back to the sunset.",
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
  soundcraft: {
    src: "/store-preview/apps/soundcraft-clip.mp4?v=ce4bbe5ca6",
    poster: "/store-preview/apps/soundcraft-clip.webp?v=86caab4ff1",
    width: 1280,
    height: 744,
    alt: "SoundCraft audio editor with six waveform tracks playing; the playhead moves across the tracks and returns to the beginning. Cropped.",
  },
  vectorcraft: {
    src: "/store-preview/apps/vectorcraft-clip.mp4?v=8b81ab9565",
    poster: "/store-preview/apps/vectorcraft-clip.webp?v=89019d21a9",
    width: 1280,
    height: 800,
    alt: "VectorCraft neon poster: the sun is dragged down behind the mountains, a sliver still showing at the lowest point, then dragged back to its starting place.",
  },
};

export function appClip(app: Pick<App, "id">): AppClip | undefined {
  return clips[app.id];
}
