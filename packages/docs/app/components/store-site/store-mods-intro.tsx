import { useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { apps } from "./store-content";
import { useModCopy } from "./store-mods-copy";
import { modIcon, mods, type Mod } from "./store-mods-data";
import { modHref, modsIntroId } from "./store-pages";
import { Rail } from "./store-rail";
import { useStorePath } from "./store-site-flag";
import { AppIcon, Shelf, StoreScreenshot } from "./store-tiles";

export type HeroVersion = "1" | "2" | "3";
type Example = {
  id: Mod["id"];
  before: string;
  after: string;
  // Both pictures use the same crop so the change stays easy to compare.
  position?: string;
  zoom?: number;
};

const media = "/store-preview/mods/";
const examples: Example[] = [
  {
    id: "photocraft-darkroom",
    before: "photocraft-darkroom-before",
    after: "photocraft-darkroom-after",
  },
  {
    id: "excalidraw-tidy-diagram",
    before: "excalidraw-board-before",
    after: "excalidraw-board-after",
  },
  {
    id: "figcraft-classic-tools",
    before: "figcraft-classic-tools-light-before",
    after: "figcraft-classic-tools-light-after",
  },
  {
    id: "figcraft-simulate-colorblindness",
    before: "figcraft-simulate-colorblindness-before",
    after: "figcraft-simulate-colorblindness",
    position: "100% 100%",
    zoom: 1.45,
  },
];
const shown = examples.flatMap((example) => {
  const mod = mods.find((entry) => entry.id === example.id);
  const app = mod && apps.find((entry) => entry.id === mod.app);
  return mod && app ? [{ ...example, mod, app }] : [];
});
type Shown = (typeof shown)[number];

const muted = "text-[var(--b-text-secondary)]";
const frame =
  "block overflow-hidden rounded-xl border border-solid border-[var(--b-border-default)]";
const heading =
  "m-0 scroll-mt-36 text-balance font-medium leading-[1.05] tracking-[-0.04em] ";

function Shot({
  example,
  step,
  hero = false,
  className = "",
}: {
  example: Shown;
  step: "before" | "after";
  hero?: boolean;
  className?: string;
}) {
  const t = useT();
  return (
    <span className={frame + " aspect-[16/10] " + className}>
      <StoreScreenshot
        hero={hero}
        src={media + example[step] + ".webp"}
        width={1600}
        height={1000}
        alt={example.app.name + " · " + t(`store.modDetail.${step}`)}
        className="block size-full object-cover"
        style={
          example.zoom
            ? { scale: String(example.zoom), transformOrigin: example.position }
            : undefined
        }
      />
    </span>
  );
}

function Simple({
  search,
  searching,
}: {
  search: ReactNode;
  searching: boolean;
}) {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  const example = shown.at(0);
  return (
    <div className="grid items-center gap-x-12 gap-y-7 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="flex flex-col items-start gap-5">
        <h1
          id={modsIntroId}
          className={heading + "text-[clamp(42px,5.4vw,76px)]"}
        >
          {t("store.modsHero.anyTitle", {
            defaultValue: "Make an app work your way",
          })}
        </h1>
        <p
          className={
            "m-0 max-w-[44ch] text-pretty text-lg leading-snug " + muted
          }
        >
          {t("store.modsHero.anyLine", {
            defaultValue:
              "Mods add features to an app or change how it looks. Get one below, or tell your AI agent what you want.",
          })}
        </p>
        <div className="w-full max-w-md">{search}</div>
      </div>
      {example && !searching && (
        <Link
          to={modHref(path, example.mod)}
          className="group flex flex-col gap-3 text-[var(--b-text-primary)] no-underline hover:no-underline"
        >
          <span className="relative block pb-6 ps-[16%]">
            <Shot example={example} step="after" hero className="shadow-xl" />
            <Shot
              example={example}
              step="before"
              hero
              className="absolute! bottom-0 start-0 w-[44%] shadow-xl"
            />
          </span>
          <span className="flex items-center justify-end gap-2 text-sm">
            <img
              src={modIcon(example.mod)}
              alt=""
              width={20}
              height={20}
              className="rounded-md"
            />
            {t("store.modsHero.with", {
              defaultValue: "{{app}} with the {{mod}} mod",
              app: example.app.name,
              mod: copy.name(example.mod.id),
            })}
          </span>
        </Link>
      )}
    </div>
  );
}

function Steps() {
  const t = useT();
  const example = shown.at(0);
  if (!example) return null;
  const steps = [
    {
      title: t("store.modsHero.pick", { defaultValue: "Pick an app" }),
      picture: (
        <Shot example={example} step="before" hero className="aspect-[16/9]!" />
      ),
    },
    {
      title: t("store.modsHero.say", {
        defaultValue: "Say what you want changed",
      }),
      picture: (
        <span
          className={
            frame +
            " grid! aspect-[16/9] place-items-center bg-[var(--b-bg-raised)] p-[8%]"
          }
        >
          <span className="rounded-2xl rounded-ee-md bg-[var(--b-text-primary)] px-4 py-3 text-[clamp(12px,1.4vw,18px)] leading-snug text-[var(--b-bg-page)] max-md:px-3 max-md:py-2">
            {t("store.modsHero.request", {
              defaultValue: "Make the photo fill the window",
            })}
          </span>
        </span>
      ),
    },
    {
      title: t("store.modsHero.use", { defaultValue: "Use your changed app" }),
      picture: (
        <Shot example={example} step="after" hero className="aspect-[16/9]!" />
      ),
    },
  ];
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <h1
          id={modsIntroId}
          className={heading + "text-[clamp(34px,4.4vw,56px)]"}
        >
          {t("store.modsHero.askTitle", {
            defaultValue: "Change an app by asking",
          })}
        </h1>
        <p className={"m-0 text-pretty text-lg leading-snug " + muted}>
          {t("store.modsHero.askLine", {
            defaultValue:
              "That change is called a mod. Make your own, or get one that’s ready to use.",
          })}
        </p>
      </div>
      <ol className="m-0 grid list-none gap-x-5 gap-y-3 p-0 md:grid-cols-3">
        {steps.map((step, index) => (
          <li
            key={step.title}
            className="flex flex-col gap-3 max-md:grid max-md:grid-cols-[44%_minmax(0,1fr)] max-md:items-center max-md:gap-4"
          >
            {step.picture}
            <span className="flex items-baseline gap-2.5 text-[17px] font-medium leading-snug">
              <span className={"tabular-nums " + muted}>{index + 1}</span>
              {step.title}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function BeforeAfter() {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <h1
          id={modsIntroId}
          className={heading + "text-[clamp(34px,4.4vw,56px)]"}
        >
          {t("store.modsHero.changeTitle", {
            defaultValue: "See what a mod can change",
          })}
        </h1>
        <p className={"m-0 text-pretty text-lg leading-snug " + muted}>
          {t("store.modsHero.changeLine", {
            defaultValue:
              "A mod is a change to an app. Get one that’s ready to use, or ask your AI agent to make yours.",
          })}
        </p>
      </div>
      <Shelf
        title={t("store.modsHero.shelf", { defaultValue: "Before and after" })}
      >
        <Rail>
          {shown.map((example, index) => (
            <Link
              key={example.id}
              to={modHref(path, example.mod)}
              className="group flex h-full flex-col gap-4 rounded-2xl border border-solid border-[var(--b-border-default)] bg-[var(--b-bg-raised)] p-4 text-[var(--b-text-primary)] no-underline hover:no-underline"
            >
              <span className="grid grid-cols-2 gap-3">
                {(["before", "after"] as const).map((step) => (
                  <span key={step} className="flex flex-col gap-2">
                    <Shot example={example} step={step} hero={index < 2} />
                    <span
                      className={
                        "text-sm " + (step === "before" ? muted : "font-medium")
                      }
                    >
                      {t(`store.modDetail.${step}`)}
                    </span>
                  </span>
                ))}
              </span>
              <span className="flex items-center gap-3">
                <AppIcon app={example.app} size={40} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">
                    {copy.name(example.mod.id)}
                  </span>
                  <span
                    className={"line-clamp-2 text-sm leading-snug " + muted}
                  >
                    {copy.summary(example.mod.id)}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-[color-mix(in_srgb,currentColor_9%,transparent)] px-3.5 py-1.5 text-sm font-medium max-sm:hidden">
                  {t("store.viewMod")}
                </span>
              </span>
            </Link>
          ))}
        </Rail>
      </Shelf>
    </div>
  );
}

export function ModsHero({
  version,
  search,
  searching,
}: {
  version: HeroVersion;
  search: ReactNode;
  searching: boolean;
}) {
  if (version === "2") return <Steps />;
  if (version === "3") return <BeforeAfter />;
  return <Simple search={search} searching={searching} />;
}
