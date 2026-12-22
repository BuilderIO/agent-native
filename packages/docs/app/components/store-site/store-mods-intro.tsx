import { useT } from "@agent-native/core/client/i18n";
import { IconArrowDown, IconArrowRight } from "@tabler/icons-react";
import { useState } from "react";
import { Link } from "react-router";

import { apps } from "./store-content";
import { useModCopy } from "./store-mods-copy";
import { modIcon, mods, type Mod } from "./store-mods-data";
import { modHref, modsIntroId } from "./store-pages";
import { useStorePath } from "./store-site-flag";
import { AppIcon, StoreScreenshot } from "./store-tiles";

type Pair = {
  before: string;
  after: string;
  theme?: "light" | "dark";
};
type Example = {
  id: Mod["id"];
  pairs: Pair[];
  alt: Record<"before" | "after", string>;
  captionKey?: string;
};

const media = "/store-preview/mods/";
const examples: Example[] = [
  {
    id: "photocraft-darkroom",
    pairs: [
      {
        before: "photocraft-darkroom-before",
        after: "photocraft-darkroom-after",
      },
    ],
    alt: {
      before: "store.modsWhat.darkroomBefore",
      after: "store.modsWhat.darkroomAfter",
    },
    captionKey: "store.modsWhat.darkroomAfter",
  },
  {
    id: "figcraft-classic-tools",
    pairs: [
      {
        before: "figcraft-classic-tools-light-before",
        after: "figcraft-classic-tools-light-after",
        theme: "light",
      },
      {
        before: "figcraft-classic-tools-dark-before",
        after: "figcraft-classic-tools-dark-after",
        theme: "dark",
      },
    ],
    alt: {
      before: "store.modImages.figcraft.before",
      after: "store.modImages.figcraft.after",
    },
  },
  {
    id: "excalidraw-tidy-diagram",
    pairs: [
      {
        before: "excalidraw-tidy-diagram-before",
        after: "excalidraw-tidy-diagram-result",
      },
    ],
    alt: {
      before: "store.modGuides.excalidraw-tidy-diagram.beforeAlt",
      after: "store.modGuides.excalidraw-tidy-diagram.alt",
    },
  },
];
const shown = examples.flatMap((example) => {
  const mod = mods.find((entry) => entry.id === example.id);
  const app = mod && apps.find((entry) => entry.id === mod.app);
  return mod && app ? [{ ...example, mod, app }] : [];
});

const muted = "text-[var(--b-text-secondary)]";
const textLink =
  "inline-flex items-center gap-1 whitespace-nowrap font-medium text-[var(--b-text-primary)] underline-offset-4 hover:underline";

export function ModsIntro() {
  const t = useT();
  return (
    <div id={modsIntroId} className="scroll-mt-36">
      <h1 className="m-0 mb-4 text-balance text-[clamp(32px,8vw,44px)] font-medium leading-[1.1] tracking-[-0.04em]">
        {t("store.modsWhat.title")}
      </h1>
      <p
        className={"m-0 max-w-[76ch] text-pretty text-lg leading-snug " + muted}
      >
        {t("store.modsWhat.body")}
      </p>
      <p
        className={"m-0 mt-2.5 max-w-[88ch] text-[15px] leading-snug " + muted}
      >
        {t("store.modsWhat.developers")}
      </p>
    </div>
  );
}

export function ModsIntroLinks({ browseId }: { browseId: string }) {
  const t = useT();
  const path = useStorePath();
  return (
    <div className="flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
      <a className={textLink} href={"#" + browseId}>
        {t("store.modsWhat.browse")}
        <IconArrowDown size={15} aria-hidden />
      </a>
      <Link className={textLink} to={path("/docs/mods")}>
        {t("store.modsWhat.guide")}
        <IconArrowRight size={15} className="rtl:rotate-180" aria-hidden />
      </Link>
    </div>
  );
}

export function ModExamples() {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const [selected, setSelected] = useState(0);
  const current = shown.at(selected);
  if (!current) return null;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-5 md:grid-cols-2">
        {(["before", "after"] as const).map((step) => (
          <figure key={step} className="m-0 flex min-w-0 flex-col gap-2.5">
            <figcaption className="flex min-w-0 items-center gap-2 text-sm font-medium">
              <span className="shrink-0 max-sm:hidden">
                {step === "before" ? (
                  <AppIcon app={current.app} size={20} />
                ) : (
                  <img
                    loading="lazy"
                    decoding="async"
                    src={modIcon(current.mod)}
                    alt=""
                    width={20}
                    height={20}
                    className="block rounded-md"
                  />
                )}
              </span>
              <span className={muted}>{t(`store.modDetail.${step}`)}</span>
              <span>
                {step === "before"
                  ? current.app.name
                  : t("store.modsWhat.with", {
                      app: current.app.name,
                      mod: copy.name(current.mod.id),
                    })}
              </span>
            </figcaption>
            <div className="grid">
              {shown.flatMap((example, index) =>
                example.pairs.map((pair) => (
                  <div
                    key={pair[step]}
                    className={
                      "col-start-1 row-start-1 motion-safe:transition-[opacity,visibility] motion-safe:duration-300 " +
                      (index === selected ? "" : "invisible opacity-0")
                    }
                  >
                    <StoreScreenshot
                      hero={index === 0}
                      src={media + pair[step] + ".webp"}
                      width={1600}
                      height={1000}
                      alt={example.app.name + " · " + t(example.alt[step])}
                      className={
                        "h-auto w-full rounded-xl border border-solid border-[var(--b-border-default)] " +
                        (pair.theme ? "theme-img-" + pair.theme : "block")
                      }
                    />
                  </div>
                )),
              )}
            </div>
          </figure>
        ))}
      </div>
      <div className="grid items-center gap-x-5 gap-y-3 md:grid-cols-2">
        <div
          role="group"
          aria-label={t("guides.mods")}
          className="flex flex-wrap gap-2"
        >
          {shown.map(({ app, mod }, index) => (
            <button
              key={mod.id}
              type="button"
              aria-pressed={index === selected}
              onClick={() => setSelected(index)}
              className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-solid border-[var(--b-border-default)] bg-transparent py-1.5 ps-2 pe-3.5 text-sm text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)] aria-pressed:border-[var(--b-text-primary)] aria-pressed:text-[var(--b-text-primary)] max-sm:min-h-11"
            >
              <AppIcon app={app} size={22} />
              {copy.name(mod.id)}
            </button>
          ))}
        </div>
        <p
          aria-live="polite"
          className={
            "m-0 text-[15px] leading-snug min-h-[3lh] md:min-h-[2lh] md:content-center " +
            muted
          }
        >
          {current.captionKey
            ? t(current.captionKey)
            : copy.summary(current.mod.id)}{" "}
          <Link className={textLink} to={modHref(path, current.mod)}>
            {t("store.viewMod")}
            <IconArrowRight size={15} className="rtl:rotate-180" aria-hidden />
          </Link>
        </p>
      </div>
    </div>
  );
}
