import { useState } from "react";

import { lightBackground, pictureCredit } from "./guides/picture-credits";
import type { AppClip } from "./store-app-clips";
import { EvenIcon } from "./store-even-icon";
import { Highlights } from "./store-highlights";
import { creditText, PictureCredit } from "./store-picture-credit";
import { cardSizes, StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

type EditorWindow = {
  name: string;
  icon: string;
  shot: { src: string; width: number; height: number };
  alt: string;
  caption?: string | undefined;
  galleryCreditHref?: string | undefined;
  /** Credits the clip here even when the picture it replaces needs no credit. */
  creditsClip?: boolean | undefined;
  /** Plays in place of the picture while its window is in front. */
  clip?: AppClip | undefined;
};

/** The page heading: beside its pictures, or one column when it has none. */
export const heroGrid = (pictures: number) =>
  "grid items-center gap-8" + (pictures ? " md:grid-cols-2" : "");
export const heroText = (pictures: number) =>
  "flex min-w-0 flex-col gap-5" + (pictures ? "" : " lg:max-w-[75%]");

export function EditorWindows({
  windows,
  note,
}: {
  windows: EditorWindow[];
  note?: string | undefined;
}) {
  const [active, setActive] = useState(0);
  // Only the edges of a window behind show, so a small copy does until it has
  // been in front. The sharper one is decoded before it takes over, so the
  // window never flashes empty.
  const [opened, setOpened] = useState([0]);
  function select(index: number) {
    setActive(index);
    if (!opened.includes(index)) setOpened([...opened, index]);
  }
  const step = 13 / Math.max(1, windows.length - 1);
  const offset = (windows.length - 1) * step;
  // A clip's credit takes the place of its still's. App pages credit every clip.
  const credited = windows.flatMap(
    ({ name, shot, clip, galleryCreditHref, creditsClip }, i) => {
      const credit = pictureCredit(shot.src);
      if (
        !creditsClip &&
        (!credit ||
          credit.credits.some(({ href }) => href && href === galleryCreditHref))
      )
        return [];
      const src = clip ? (clip.src.split("?")[0] ?? clip.src) : shot.src;
      return pictureCredit(src) ? [{ name, src, front: i === active }] : [];
    },
  );
  return (
    <div className="min-w-0">
      <div className="relative aspect-[8/5]">
        {windows.map(({ name, shot, alt, clip }, i) => {
          const picture = clip ? { ...clip, src: clip.poster } : shot;
          const depth = (i - active + windows.length) % windows.length;
          const ratio = picture.width / picture.height / (8 / 5);
          const frame = 100 - offset;
          const width = frame * Math.min(1, ratio);
          const height = frame * Math.min(1, 1 / ratio);
          const box = {
            "aria-hidden": depth !== 0,
            className:
              "absolute rounded-lg shadow-xl motion-safe:transition-[left,top]",
            style: {
              width: width + "%",
              left:
                (windows.length === 1 ? (100 - width) / 2 : depth * step) + "%",
              top:
                (windows.length === 1
                  ? (100 - height) / 2
                  : offset - depth * step) + "%",
              height: height + "%",
              zIndex: windows.length - depth,
            },
          };
          const sizes = opened.includes(i) ? cardSizes : "200px";
          return (
            <div key={name} {...box}>
              {clip ? (
                <StoreVideo
                  hero
                  zoom={false}
                  still={depth !== 0}
                  sizes={sizes}
                  decoding="sync"
                  clip={clip}
                  poster={picture.src}
                  alt={alt}
                />
              ) : (
                <StoreScreenshot
                  src={picture.src}
                  width={picture.width}
                  height={picture.height}
                  hero
                  fetchPriority={i === 0 ? "high" : undefined}
                  sizes={sizes}
                  decoding="sync"
                  alt={alt}
                  className={
                    "h-full w-full rounded-lg object-contain" +
                    (lightBackground(picture.src) ? " bg-white" : "")
                  }
                />
              )}
              {depth > 0 && (
                <button
                  type="button"
                  tabIndex={-1}
                  aria-label={name}
                  className="absolute inset-0 cursor-pointer rounded-[inherit]"
                  onClick={() => select(i)}
                />
              )}
            </div>
          );
        })}
      </div>
      {windows[active]?.caption && (
        <p className="mt-2 mb-0 text-center text-sm text-[var(--b-text-secondary)]">
          {windows[active].caption}
        </p>
      )}
      {windows.length > 1 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1">
          {windows.map(({ name, icon }, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={active === i}
              onClick={() => select(i)}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-[var(--b-radius)] px-3 text-sm text-[var(--b-text-secondary)] hover:bg-white/5 aria-pressed:bg-white/10 light:hover:bg-black/4 light:aria-pressed:bg-black/7 aria-pressed:text-[var(--b-text-primary)]"
            >
              <EvenIcon src={icon} size={22} />
              {name}
            </button>
          ))}
        </div>
      )}
      {credited.length > 0 && (
        <div className={"mt-2 grid grid-cols-1 text-center " + creditText}>
          {credited.map(({ name, src, front }) => (
            <span
              key={name}
              aria-hidden={!front}
              className={
                "col-start-1 row-start-1" + (front ? "" : " invisible")
              }
            >
              <PictureCredit src={src} />
            </span>
          ))}
        </div>
      )}
      {note && (
        <p className="mt-3 mb-0 text-center text-sm text-[var(--b-text-secondary)]">
          <Highlights text={note} />
        </p>
      )}
    </div>
  );
}
