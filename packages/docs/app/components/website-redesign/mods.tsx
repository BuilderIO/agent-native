import "./mods.css";
import { useLocale, useT } from "@agent-native/core/client/i18n";
import {
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
} from "@tabler/icons-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";

import { BeforeAfter, beforeAfterShot } from "../before-after";
import { sitePathForLocale } from "../docs-locale";
import { joinPlayback } from "../store-site/store-demo-playback";
import { GridInner, PageSection } from "./page-grid";
import { SectionCopy } from "./section-intro";

const PICTURES = "/store-preview/framework/calendar/";
const VERSIONS = ["family", "freelancer", "day"] as const;
type Version = (typeof VERSIONS)[number];

function Example() {
  const t = useT();
  const root = useRef<HTMLDivElement>(null);
  const shots = useRef<Partial<Record<Version, HTMLImageElement | null>>>({});
  const wanted = useRef<Version>("family");
  const [shown, setShown] = useState<{
    now: Version;
    last?: Version | undefined;
  }>({
    now: "family",
  });
  const [paused, setPaused] = useState(false);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    if (!root.current) return;
    const playback = joinPlayback(root.current, setInView);
    return () => playback.leave();
  }, []);

  async function show(version: Version) {
    wanted.current = version;
    await shots.current[version]?.decode?.().catch(() => {});
    if (wanted.current !== version) return;
    setShown(({ now, last }) =>
      now === version ? { now, last } : { now: version, last: now },
    );
  }

  function layer(version: Version) {
    if (version === shown.now) return shown.last ? "next" : "first";
    return version === shown.last ? "last" : undefined;
  }

  const Icon = paused ? IconPlayerPlayFilled : IconPlayerPauseFilled;
  return (
    <div
      ref={root}
      data-paused={paused || undefined}
      data-waiting={!inView || undefined}
      className="framework-mods flex flex-col gap-[var(--spacing-8)]"
    >
      <div data-hold dir="ltr">
        <BeforeAfter
          compact
          before={
            <img
              src={`${PICTURES}original.webp`}
              alt={t("homepage.mods.original")}
              width={1000}
              height={625}
              loading="lazy"
              decoding="async"
              className={beforeAfterShot}
            />
          }
          after={
            <span className="relative isolate block aspect-[16/10]">
              {VERSIONS.map((version) => (
                <span
                  key={version}
                  data-layer={layer(version)}
                  className="framework-mods-shot"
                >
                  <img
                    src={`${PICTURES}${version}.webp`}
                    srcSet={`${PICTURES}${version}-800.webp 800w, ${PICTURES}${version}.webp 1600w`}
                    sizes="(min-width: 1024px) 660px, 80vw"
                    alt=""
                    width={1600}
                    height={1000}
                    loading="lazy"
                    decoding="async"
                    className={beforeAfterShot}
                    ref={(img) => {
                      shots.current[version] = img;
                    }}
                  />
                </span>
              ))}
            </span>
          }
        />
      </div>
      <div className="flex items-start gap-[var(--spacing-6)] mobile:gap-[var(--spacing-3)]">
        {VERSIONS.map((version, index) => {
          const on = version === shown.now;
          return (
            <button
              key={version}
              type="button"
              data-hold
              aria-pressed={on}
              onClick={() => {
                setPaused(true);
                void show(version);
              }}
              className={`min-w-0 flex-1 cursor-pointer rounded-sm border-0 bg-transparent p-0 pb-1 text-start font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-2)] font-medium leading-[1.35] outline-offset-4 transition-colors hover:text-[var(--b-text-primary)] ${on ? "text-[var(--b-text-primary)]" : "text-[var(--b-text-secondary)]"}`}
            >
              <span className="mb-[var(--spacing-3)] block h-[2px] overflow-hidden rounded-full bg-[var(--b-border-title-row)]">
                {on && (
                  <span
                    onAnimationEnd={() =>
                      void show(
                        VERSIONS[(index + 1) % VERSIONS.length] ?? "family",
                      )
                    }
                    className="framework-mods-fill block h-full bg-[var(--b-text-primary)]"
                  />
                )}
              </span>
              {t(`homepage.mods.versions.${version}`)}
            </button>
          );
        })}
        <button
          type="button"
          aria-label={t(
            paused ? "desktopHome.playFilm" : "desktopHome.pauseFilm",
          )}
          onClick={() => setPaused(!paused)}
          className="framework-mods-toggle flex size-[40px] shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-transparent p-0 text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)]"
        >
          <Icon size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}

export function Mods() {
  const t = useT();
  const { locale } = useLocale();
  return (
    <PageSection gridLines="edges">
      <GridInner className="grid grid-cols-1 items-center border-t border-solid border-[var(--b-border-subtle)] lg:grid-cols-3">
        <div className="flex flex-col items-start gap-[var(--spacing-6)] p-[var(--spacing-10)] mobile:px-[var(--spacing-6)] mobile:pb-0 mobile:pt-[var(--spacing-12)] lg:py-[var(--spacing-16)] lg:pe-0">
          <SectionCopy title={t("homepage.mods.title")}>
            {t("homepage.mods.body")}
          </SectionCopy>
          <Link
            to={sitePathForLocale("/docs/mods", locale) + "#your-own-app"}
            className="font-[family-name:var(--b-font-sans)] text-[length:var(--b-t-paragraph-1)] text-[var(--b-text-primary)] underline decoration-[var(--b-text-muted)] underline-offset-4 hover:decoration-[var(--b-text-primary)]"
          >
            {t("homepage.mods.link")}
          </Link>
        </div>
        <div className="px-[var(--spacing-10)] py-[var(--spacing-12)] mobile:px-[var(--spacing-6)] mobile:py-[var(--spacing-10)] lg:col-span-2">
          <Example />
        </div>
      </GridInner>
    </PageSection>
  );
}
