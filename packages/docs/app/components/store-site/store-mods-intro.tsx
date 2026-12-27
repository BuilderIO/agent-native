import { useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { BeforeAfter, beforeAfterShot } from "../before-after";
import { darkroomExample } from "./darkroom-example";
import { apps } from "./store-content";
import { useModCopy } from "./store-mods-copy";
import { mods } from "./store-mods-data";
import { modHref, modsIntroId } from "./store-pages";
import { useStorePath } from "./store-site-flag";
import { AppIcon, StoreScreenshot } from "./store-tiles";
import { StoreVideo } from "./store-video";

const mod = mods.find((entry) => entry.id === "photocraft-darkroom");
const app = apps.find((entry) => entry.id === mod?.app);

const clip = {
  src: "/store-preview/mods/photocraft-darkroom-lake.mp4?v=bd6ef1dbca",
  width: 1280,
  height: 800,
};

const captionLink =
  "group inline-block rounded-sm text-[var(--b-text-primary)] no-underline outline-offset-2 hover:no-underline";

function ModExample() {
  const t = useT();
  const path = useStorePath();
  const copy = useModCopy();
  if (!mod || !app) return null;
  const { before, after } = darkroomExample;
  const names = {
    "[app]": (
      <Link
        key="app"
        to={path("/apps/store/" + app.id)}
        className={captionLink}
      >
        <span className="me-2 inline-block align-middle">
          <AppIcon app={app} size={20} />
        </span>
        <span className="underline underline-offset-4 group-hover:decoration-2">
          {app.name}
        </span>
      </Link>
    ),
    "[mod]": (
      <Link key="mod" to={modHref(path, mod)} className={captionLink}>
        <span className="underline underline-offset-4 group-hover:decoration-2">
          {copy.name(mod.id)}
        </span>
      </Link>
    ),
  };
  // Each language keeps its own word order around the two links.
  const caption = t("store.modsWhat.with", { app: "[app]", mod: "[mod]" })
    .split(/(\[app\]|\[mod\])/)
    .map((part) => (part === "[app]" || part === "[mod]" ? names[part] : part));
  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <BeforeAfter
          before={
            <StoreScreenshot
              hero
              fetchPriority="high"
              src={before}
              sizes="(min-width: 1024px) 260px, 40vw"
              width={1600}
              height={1000}
              alt={t("store.modsWhat.darkroomBefore")}
              className={beforeAfterShot}
            />
          }
          after={
            <span className={`relative ${beforeAfterShot}`}>
              <StoreVideo
                hero
                fill
                zoom={false}
                clip={clip}
                poster={after}
                sizes="(min-width: 1024px) 500px, 76vw"
                alt={t("store.modsWhat.darkroomAfter")}
              />
            </span>
          }
        />
        {/* The playback button can't sit inside a link, so the link covers the pictures. */}
        <Link
          to={modHref(path, mod)}
          aria-label={copy.name(mod.id)}
          className="absolute inset-0 z-10 rounded-xl"
        />
      </div>
      <p className="m-0 text-end text-sm text-[var(--b-text-secondary)]">
        {caption}
      </p>
    </div>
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
      <div
        className={searching ? "contents" : "flex flex-col items-start gap-5"}
      >
        <h1
          id={modsIntroId}
          className={
            searching
              ? "m-0 text-balance text-[clamp(32px,4vw,56px)] font-medium leading-[1.05] tracking-[-0.04em]"
              : "m-0 scroll-mt-36 text-balance text-[clamp(42px,5.4vw,76px)] font-medium leading-[1.05] tracking-[-0.04em]"
          }
        >
          {searching ? t("store.modsShelf") : t("store.modsWhat.heading")}
        </h1>
        {!searching && (
          <p className="m-0 max-w-[44ch] text-pretty text-lg leading-snug text-[var(--b-text-secondary)]">
            {t("store.modsWhat.intro")}
          </p>
        )}
        <div
          className={
            searching
              ? "w-full max-w-sm lg:justify-self-end"
              : "w-full max-w-md"
          }
        >
          {search}
        </div>
        {!searching && (
          <Link
            to={path("/docs/mods")}
            className="text-sm text-[var(--b-text-secondary)] underline-offset-4 hover:underline"
          >
            {t("store.modsWhat.guide")}
          </Link>
        )}
      </div>
      {!searching && <ModExample />}
    </div>
  );
}
