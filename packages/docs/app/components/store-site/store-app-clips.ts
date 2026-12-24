import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import type { App } from "./store-content";

/**
 * `poster` is the clip’s own first frame, so nothing jumps when it starts. Give
 * both files the shape of the app’s first listing picture, whose place they take.
 */
export type AppClip = StoreClip & { poster: string; alt: string };

const clips: Record<string, AppClip> = {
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
  lightcraft: {
    src: "/store-preview/apps/lightcraft-clip.mp4?v=de748f05ca",
    poster: "/store-preview/apps/lightcraft-clip.webp?v=a69272d8d9",
    width: 1280,
    height: 800,
    alt: "A dark photo of the Matterhorn in LightCraft gets brighter as the Exposure slider moves right, then returns to the start.",
  },
  photocraft: {
    src: "/store-preview/apps/photocraft-clip.mp4?v=5fc14d4f3d",
    poster: "/store-preview/apps/photocraft-clip.webp?v=9bf1ee51f7",
    width: 1280,
    height: 800,
    alt: "Hokusai's great wave print in PhotoCraft. Dragging a point on the curve makes the print lighter, then darker, then it returns to the start.",
  },
};

export function appClip(app: App): AppClip | undefined {
  return clips[app.id];
}
