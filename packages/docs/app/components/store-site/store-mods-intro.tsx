import { useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { apps } from "./store-content";
import { useModCopy } from "./store-mods-copy";
import { mods } from "./store-mods-data";
import { modHref, modsIntroId } from "./store-pages";
import { useStorePath } from "./store-site-flag";
import { StoreScreenshot } from "./store-tiles";

const mod = mods.find((entry) => entry.id === "photocraft-darkroom");
const app = apps.find((entry) => entry.id === mod?.app);

// Logical borders mirror the arrow in right-to-left languages.
const line = "absolute border-0 border-solid border-current";
const head = "absolute size-2 border-0 border-solid border-current";

// Phones: right from the app, then down to the result.
// Wider screens: down from the app, then across to the result.
function Arrow() {
  return (
    <span aria-hidden className="text-[var(--b-text-secondary)]">
      <span
        className={
          line +
          " start-2 end-5 top-[45px] -bottom-3 rounded-se-xl border-t-[1.5px] border-e-[1.5px] md:hidden"
        }
      >
        <span
          className={
            head +
            " -bottom-px -end-[4.75px] rotate-45 border-b-[1.5px] border-e-[1.5px] rtl:-rotate-45"
          }
        />
      </span>
      <span
        className={
          line +
          " start-6 -end-3 top-2 bottom-7 lg:max-xl:bottom-4 rounded-es-xl border-b-[1.5px] border-s-[1.5px] max-md:hidden"
        }
      >
        <span
          className={
            head +
            " -bottom-[4.75px] -end-px rotate-45 border-t-[1.5px] border-e-[1.5px] rtl:-rotate-45"
          }
        />
      </span>
    </span>
  );
}

function ModExample() {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  if (!mod || !app) return null;
  function shot(step: "before" | "after") {
    return (
      <StoreScreenshot
        hero
        src={`/store-preview/mods/photocraft-darkroom-${step}.webp`}
        width={1920}
        height={1200}
        alt={t(
          step === "before"
            ? "store.modsWhat.darkroomBefore"
            : "store.modsWhat.darkroomAfter",
        )}
        className="block h-auto w-full rounded-lg border border-solid border-[var(--b-border-default)] md:rounded-xl"
      />
    );
  }
  return (
    <Link
      to={modHref(path, mod)}
      className="grid grid-cols-[42%_minmax(0,1fr)] gap-y-5 text-[var(--b-text-primary)] no-underline hover:no-underline md:grid-cols-[36%_minmax(0,1fr)] md:grid-rows-[auto_minmax(0,1fr)] md:gap-x-5 md:gap-y-0"
    >
      {shot("before")}
      <span className="relative md:min-h-28 lg:max-xl:min-h-0">
        <Arrow />
        <span className="block ps-4 pe-9 pt-[54px] text-[13px] font-medium leading-snug md:absolute md:start-11 md:end-2 md:bottom-10 md:p-0 md:text-[15px] lg:max-xl:bottom-6 lg:max-xl:text-[13px]">
          {t("store.modsWhat.with", { app: app.name, mod: copy.name(mod.id) })}
        </span>
      </span>
      <span className="max-md:col-span-2 md:col-start-2 md:row-span-2 md:row-start-1">
        {shot("after")}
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
  return (
    <div className="grid items-center gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="flex flex-col items-start gap-5">
        <h1
          id={modsIntroId}
          className="m-0 scroll-mt-36 text-balance text-[clamp(42px,5vw,72px)] font-medium leading-[1.05] tracking-[-0.04em]"
        >
          {t("store.modsWhat.heading")}
        </h1>
        <p className="m-0 max-w-[44ch] text-pretty text-lg leading-snug text-[var(--b-text-secondary)]">
          {t("store.modsWhat.intro")}
        </p>
        <div className="w-full max-w-md">{search}</div>
      </div>
      {!searching && <ModExample />}
    </div>
  );
}
