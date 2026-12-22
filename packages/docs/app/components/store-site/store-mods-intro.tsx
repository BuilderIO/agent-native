import { useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { apps } from "./store-content";
import { useModCopy } from "./store-mods-copy";
import { modIcon, mods } from "./store-mods-data";
import { modHref, modsIntroId } from "./store-pages";
import { useStorePath } from "./store-site-flag";
import { smallerCopies, StoreScreenshot } from "./store-tiles";

const mod = mods.find((entry) => entry.id === "photocraft-darkroom");
const app = apps.find((entry) => entry.id === mod?.app);

function ModExample() {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  if (!mod || !app) return null;
  function shot(step: "before" | "after") {
    const src = `/store-preview/mods/photocraft-darkroom-${step}.webp`;
    return (
      <StoreScreenshot
        hero
        fetchPriority="high"
        src={src}
        srcSet={smallerCopies(src, 1920)}
        sizes={
          step === "before"
            ? "(min-width: 1024px) 260px, 40vw"
            : "(min-width: 1024px) 500px, 76vw"
        }
        width={1600}
        height={1000}
        alt={t(
          step === "before"
            ? "store.modsWhat.darkroomBefore"
            : "store.modsWhat.darkroomAfter",
        )}
        className="block aspect-[16/10] h-auto w-full rounded-xl border border-solid border-[var(--b-border-default)] object-cover shadow-xl"
      />
    );
  }
  return (
    <Link
      to={modHref(path, mod)}
      className="flex flex-col gap-3 text-[var(--b-text-primary)] no-underline hover:no-underline"
    >
      <span className="relative block pb-6 ps-[16%]">
        {shot("after")}
        <span className="absolute bottom-0 start-0 w-[44%]">
          {/* From the app, up to the same app with the mod. */}
          <svg
            aria-hidden
            viewBox="0 0 56 48"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="absolute bottom-full end-[66%] mb-2 h-auto w-[22%] max-w-16 text-[var(--b-text-secondary)] rtl:-scale-x-100"
          >
            <path
              vectorEffect="non-scaling-stroke"
              d="M8 46C10 24 26 10 53 10M44 3l9 7-9 7"
            />
          </svg>
          {shot("before")}
        </span>
      </span>
      <span className="flex items-center justify-end gap-2 text-sm">
        <img
          src={modIcon(mod)}
          alt=""
          width={20}
          height={20}
          loading="lazy"
          decoding="async"
          className="rounded-md"
        />
        {t("store.modsWhat.with", { app: app.name, mod: copy.name(mod.id) })}
      </span>
    </Link>
  );
}

export function ModsIntro({
  search,
  searching,
}: {
  search: ReactNode;
  searching: boolean;
}) {
  const t = useT();
  const path = useStorePath();
  return (
    <div className="grid items-center gap-x-12 gap-y-7 lg:grid-cols-2">
      <div className="flex flex-col items-start gap-5">
        <h1
          id={modsIntroId}
          className="m-0 scroll-mt-36 text-balance text-[clamp(42px,5.4vw,76px)] font-medium leading-[1.05] tracking-[-0.04em]"
        >
          {t("store.modsWhat.heading")}
        </h1>
        <p className="m-0 max-w-[44ch] text-pretty text-lg leading-snug text-[var(--b-text-secondary)]">
          {t("store.modsWhat.intro")}
        </p>
        <div className="w-full max-w-md">{search}</div>
        <Link
          to={path("/docs/mods")}
          className="text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline"
        >
          {t("store.modsWhat.guide")}
        </Link>
      </div>
      {!searching && <ModExample />}
    </div>
  );
}
