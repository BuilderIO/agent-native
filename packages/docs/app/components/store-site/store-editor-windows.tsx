import { useState } from "react";

import { pictureCredit } from "./guides/picture-credits";
import type { AppClip } from "./store-app-clips";
import { EvenIcon } from "./store-even-icon";
import { Highlights } from "./store-highlights";
import { PictureCredit } from "./store-picture-credit";
import { StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

type EditorWindow = {
  name: string;
  icon: string;
  shot: { src: string; width: number; height: number };
  alt: string;
  caption?: string | undefined;
  galleryCreditHref?: string | undefined;
  /** Plays in place of the picture while its window is in front. */
  clip?: AppClip | undefined;
};

/** The picture to show, and the file its credit is under. */
function shown({ shot, clip }: EditorWindow) {
  return clip
    ? { ...clip, src: clip.poster, credited: clip.src.split("?")[0] ?? "" }
    : { ...shot, credited: shot.src };
}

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
  const step = 13 / Math.max(1, windows.length - 1);
  const offset = (windows.length - 1) * step;
  const credited = windows.filter((window) => {
    const credit = pictureCredit(shown(window).credited);
    return credit && (window.clip || credit.href !== window.galleryCreditHref);
  });
  return (
    <div className="min-w-0">
      <div className="relative aspect-[8/5]">
        {windows.map((window, i) => {
          const { name, alt, clip } = window;
          const { src, width: across, height: down } = shown(window);
          const depth = (i - active + windows.length) % windows.length;
          const ratio = across / down / (8 / 5);
          const frame = 100 - offset;
          const width = frame * Math.min(1, ratio);
          const height = frame * Math.min(1, 1 / ratio);
          const box = {
            "aria-hidden": depth !== 0,
            className:
              "absolute rounded-lg shadow-xl motion-safe:transition-[left,top] " +
              (depth === 0 ? "cursor-zoom-in" : "pointer-events-none"),
            style: {
              width: width + "%",
              left: (100 - offset - width) / 2 + depth * step + "%",
              top: (100 - offset - height) / 2 + offset - depth * step + "%",
              height: height + "%",
              zIndex: windows.length - depth,
            },
          };
          const still = (
            <StoreScreenshot
              src={src}
              width={across}
              height={down}
              hero
              alt={alt}
              className={
                "h-full w-full rounded-lg object-contain" +
                (pictureCredit(src)?.lightBackground ? " bg-white" : "")
              }
            />
          );
          // The playback button can't sit inside the link to the picture.
          return clip ? (
            <div key={name} {...box}>
              {depth === 0 ? (
                <StoreVideo hero clip={clip} poster={src} alt={alt} />
              ) : (
                still
              )}
            </div>
          ) : (
            <a
              key={name}
              href={depth === 0 ? src : undefined}
              target="_blank"
              rel="noreferrer"
              {...box}
            >
              {still}
            </a>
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
              onClick={() => setActive(i)}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full px-3 text-sm text-[var(--b-text-secondary)] hover:bg-white/5 aria-pressed:bg-white/10 light:hover:bg-black/4 light:aria-pressed:bg-black/7 aria-pressed:text-[var(--b-text-primary)]"
            >
              <EvenIcon src={icon} size={22} />
              {name}
            </button>
          ))}
        </div>
      )}
      {credited.length > 0 && (
        <div className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-[var(--b-text-secondary)]">
          {credited.map((window) => (
            <span key={window.name}>
              {windows.length > 1 && window.name + " · "}
              <PictureCredit src={shown(window).credited} />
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
