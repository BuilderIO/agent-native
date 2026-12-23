import type { StoreClip } from "../../../../mods/desktop/store/videoPlayback";
import type { App } from "./store-content";

/**
 * `poster` is the clip’s own first frame, so nothing jumps when it starts. Give
 * both files the shape of the app’s first listing picture, whose place they take.
 */
export type AppClip = StoreClip & { poster: string; alt: string };

const clips: Record<string, AppClip> = {};

export function appClip(app: App): AppClip | undefined {
  return clips[app.id];
}
