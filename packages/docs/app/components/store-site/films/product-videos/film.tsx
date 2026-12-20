import type { ComponentType } from "react";

import { at } from "../kit/data";
import { useSceneFrame } from "../kit/Scene";
import { AbsoluteFill } from "../runtime";

// A product video is a list of beats (segments), each drawn from its own local frame `f`
// (30fps scene frames, 0 at the beat's start). Videos render at 60fps from the same timeline.
export type Beat = {
  name: string;
  len: number;
  C: ComponentType<{ f: number }>;
};
export type Video = {
  slug: string;
  version: string;
  beats: Beat[];
  background: string;
  width?: number;
  height?: number;
};

export const starts = (beats: Beat[]) =>
  beats.reduce<number[]>(
    (a, _, i) => [...a, i ? at(a, i - 1) + at(beats, i - 1).len : 0],
    [],
  );
export const totalFrames = (beats: Beat[]) =>
  beats.reduce((n, b) => n + b.len, 0);

// Cuts between beats are hard cuts (docs/taste.md §2.5); a beat that wants a transition draws it itself.
export function Film({ video }: { video: Video }) {
  const sf = useSceneFrame();
  const st = starts(video.beats);
  let i = video.beats.length - 1;
  while (i > 0 && sf < at(st, i)) i--;
  const C = at(video.beats, i).C;
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: video.background }}>
      <C f={sf - at(st, i)} />
    </AbsoluteFill>
  );
}

// One beat at one local frame, for review stills: props { beat: "<name>", f: <frame> }.
export function BeatStill({
  video,
  beat,
  f,
}: {
  video: Video;
  beat: string;
  f: number;
}) {
  const b = video.beats.find((x) => x.name === beat);
  if (!b) throw new Error(`${video.slug} has no beat named ${beat}`);
  return (
    <AbsoluteFill style={{ overflow: "hidden", background: video.background }}>
      <b.C f={f} />
    </AbsoluteFill>
  );
}
