import { useT } from "@agent-native/core/client/i18n";
import { useRef, useState } from "react";

import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";
import { slideCredits } from "./guides/picture-credits";
import { fullCredits } from "./guides/works";
import type { AppPicture } from "./store-app-pictures";
import { CreditLine, creditText } from "./store-picture-credit";

/**
 * The credits for an app page’s pictures, which show no text themselves. Each
 * line starts with the places of its pictures in the gallery, such as 2/5.
 */
export function AppCredits({
  pictures,
}: {
  pictures: Pick<AppPicture, "src" | "clip" | "credit" | "note">[];
}) {
  const t = useT();
  const [mode, setMode] = useState<"hover" | "pinned" | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const label = t("templateLanding.assets.imageCredits");
  const lines = new Map<
    string,
    ReturnType<typeof shown> & { places: string[] }
  >();
  for (const [index, picture] of pictures.entries()) {
    const line = shown(picture);
    if (!line.credits.length && !line.notes.length) continue;
    const key = JSON.stringify(line);
    const places = lines.get(key)?.places ?? [];
    places.push(`${index + 1}/${pictures.length}`);
    lines.set(key, { ...line, places });
  }
  if (!lines.size) return null;
  return (
    <div
      className="w-fit"
      onMouseLeave={() =>
        setMode((current) => (current === "hover" ? null : current))
      }
    >
      <Popover
        open={mode !== null}
        onOpenChange={(open) => setMode(open ? "pinned" : null)}
      >
        <PopoverTrigger
          ref={trigger}
          className="cursor-pointer border-0 bg-transparent px-0 py-2 text-xs text-[var(--b-text-tertiary)] underline-offset-4 hover:underline focus-visible:underline"
          onPointerEnter={(event) => {
            if (event.pointerType === "mouse" && !mode) setMode("hover");
          }}
          onClick={(event) => {
            if (mode === "hover") {
              event.preventDefault();
              setMode("pinned");
            }
          }}
        >
          {label}
        </PopoverTrigger>
        <PopoverContent
          aria-label={label}
          side="top"
          align="start"
          sideOffset={0}
          collisionPadding={12}
          onOpenAutoFocus={(event) => {
            if (mode === "hover") event.preventDefault();
          }}
          onEscapeKeyDown={() => {
            if (mode === "pinned") trigger.current?.focus();
          }}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onFocusCapture={() => setMode("pinned")}
          className="builder-brand-tokens max-h-[var(--radix-popover-content-available-height)] w-96 max-w-[calc(100vw-24px)] overflow-y-auto! border-solid border-[var(--b-border-default)] bg-[var(--b-bg-page)] p-4 text-xs text-[var(--b-text-secondary)]"
        >
          <a href={fullCredits} className="underline underline-offset-2">
            {label}
          </a>
          <ul
            className={
              "m-0 mt-1 max-w-[100ch] list-none space-y-1 p-0 " + creditText
            }
          >
            {[...lines].map(([key, { credits, notes, places }]) => (
              <li key={key}>
                {pictures.length > 1 && <bdi>{places.join(", ")}</bdi>}{" "}
                {notes.map((note) => t(note) + " ")}
                <CreditLine credits={credits} />
              </li>
            ))}
          </ul>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function shown(picture: Pick<AppPicture, "src" | "clip" | "credit" | "note">) {
  const { credits, note } = slideCredits(picture);
  const own = picture.note && `store.${picture.note}`;
  return { credits, notes: [...new Set([own ?? [], note ?? []].flat())] };
}
