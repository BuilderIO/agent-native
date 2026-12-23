import { useLocale, useT } from "@agent-native/core/client/i18n";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { sitePathForLocale } from "../docs-locale";
import { FeatureCell, FeatureGrid } from "./feature-grid";
import { GridInner, PageSection } from "./page-grid";
import { SectionIntro } from "./section-intro";

const block = {
  rx: 5,
  className: "fill-[var(--b-bg-prominent)]",
};

function AppSketch({
  accent,
  cursor: [x, y],
  children,
}: {
  accent: string;
  cursor: readonly [number, number];
  children: ReactNode;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 416 270"
      fill="none"
      className={`mt-[var(--spacing-4)] block h-auto w-full max-w-[433px] ${accent}`}
    >
      <rect
        x="64"
        y="28"
        width="288"
        height="212"
        rx="10"
        strokeWidth="1.5"
        strokeDasharray="6 5"
        className="stroke-[var(--b-border-title-row)]"
      />
      <circle cx="84" cy="48" r="4" className="fill-[var(--c-pink-400)]" />
      <circle cx="98" cy="48" r="4" className="fill-[var(--c-blue-500)]" />
      <circle cx="112" cy="48" r="4" className="fill-[var(--c-green-400)]" />
      {children}
      <g transform={`translate(${x} ${y})`} strokeLinejoin="round">
        <path
          d="M0 0l27 19-15 2-8 13z"
          strokeWidth="1.5"
          className="fill-current stroke-[var(--b-bg-page)]"
        />
        <rect
          x="16"
          y="32"
          width="72"
          height="24"
          rx="7"
          strokeWidth="1.75"
          className="fill-[var(--b-bg-page)] stroke-current"
        />
        <rect
          x="28"
          y="41"
          width="48"
          height="6"
          rx="3"
          className="fill-current"
        />
      </g>
    </svg>
  );
}

function List() {
  return [70, 100, 130, 160, 190].map((y) => (
    <rect key={y} x="84" y={y} width="104" height="22" {...block} />
  ));
}

function Panel() {
  return (
    <rect
      x="204"
      y="70"
      width="128"
      height="142"
      rx="8"
      strokeWidth="1.75"
      className="fill-[var(--b-bg-raised)] stroke-current"
    />
  );
}

const PARTS = [
  {
    id: "ask",
    art: (
      <AppSketch accent="text-[var(--c-pink-400)]" cursor={[304, 188]}>
        <List />
        <Panel />
        {[34, 58, 46, 82, 100].map((height, i) => (
          <rect
            key={height}
            x={218 + i * 21}
            y={198 - height}
            width="14"
            height={height}
            rx="3"
            className="fill-current"
          />
        ))}
      </AppSketch>
    ),
  },
  {
    id: "separate",
    art: (
      <AppSketch accent="text-[var(--c-green-400)]" cursor={[304, 198]}>
        <List />
        <rect
          x="204"
          y="70"
          width="128"
          height="66"
          rx="8"
          strokeWidth="1.5"
          strokeDasharray="4 4"
          className="stroke-current"
        />
        <rect x="204" y="146" width="128" height="66" {...block} />
        <rect
          x="236"
          y="52"
          width="128"
          height="66"
          rx="8"
          strokeWidth="1.75"
          className="fill-[var(--b-bg-raised)] stroke-current"
        />
        <rect
          x="252"
          y="70"
          width="96"
          height="10"
          rx="5"
          className="fill-current"
        />
        <rect x="252" y="90" width="64" height="10" {...block} />
      </AppSketch>
    ),
  },
  {
    id: "once",
    art: (
      <AppSketch accent="text-[var(--c-red-400)]" cursor={[304, 198]}>
        <rect
          x="164"
          y="70"
          width="88"
          height="36"
          rx="8"
          className="fill-current"
        />
        <path
          d="M208 106v36M208 124H122v18M208 124h86v18"
          strokeWidth="1.75"
          strokeLinejoin="round"
          className="stroke-current"
        />
        {[84, 170, 256].map((x) => (
          <rect
            key={x}
            x={x}
            y="142"
            width="76"
            height="70"
            rx="8"
            strokeWidth="1.75"
            className="fill-[var(--b-bg-raised)] stroke-current"
          />
        ))}
      </AppSketch>
    ),
  },
];

export function Mods() {
  const t = useT();
  const { locale } = useLocale();

  return (
    <PageSection>
      <SectionIntro title={t("homepage.mods.title")}>
        {t("homepage.mods.body")}{" "}
        <Link
          to={sitePathForLocale("/docs/mod-cli-publish", locale)}
          className="whitespace-nowrap text-[var(--b-text-primary)] underline decoration-[var(--b-text-muted)] underline-offset-4 hover:decoration-[var(--b-text-primary)]"
        >
          {t("homepage.mods.link")}
        </Link>
      </SectionIntro>
      <GridInner>
        <FeatureGrid>
          {PARTS.map(({ id, art }) => (
            <FeatureCell
              key={id}
              art={art}
              title={t(`homepage.mods.${id}.title`)}
              body={t(`homepage.mods.${id}.body`)}
            />
          ))}
        </FeatureGrid>
      </GridInner>
    </PageSection>
  );
}
