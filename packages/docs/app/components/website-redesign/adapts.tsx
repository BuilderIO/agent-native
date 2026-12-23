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

/* The same small app each time, with one part changed in the accent color. */
function AppSketch({
  accent,
  outline,
  cursor: [x, y],
  children,
}: {
  accent: string;
  outline?: boolean;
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
        strokeDasharray={outline ? undefined : "6 5"}
        className={
          outline ? "stroke-current" : "stroke-[var(--b-border-title-row)]"
        }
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
    id: "own",
    art: (
      <AppSketch accent="text-[var(--c-green-400)]" cursor={[304, 188]}>
        <List />
        <Panel />
        {[92, 122, 152, 182].map((y, i) => (
          <g key={y}>
            <circle
              cx="226"
              cy={y}
              r="7"
              strokeWidth="1.75"
              className={
                i < 2 ? "fill-current stroke-current" : "stroke-current"
              }
            />
            {i < 2 && (
              <path
                d={`M222.5 ${y}l2.5 2.5 4.5-5`}
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="stroke-[var(--b-bg-page)]"
              />
            )}
            <rect
              x="242"
              y={y - 5}
              width={[72, 58, 66, 40][i]}
              height="10"
              {...block}
            />
          </g>
        ))}
      </AppSketch>
    ),
  },
  {
    id: "code",
    art: (
      <AppSketch accent="text-[var(--c-red-400)]" outline cursor={[304, 198]}>
        <rect x="84" y="70" width="248" height="40" {...block} />
        {[84, 170, 256].map((x) => (
          <rect key={x} x={x} y="122" width="76" height="98" {...block} />
        ))}
        {[
          [64, 28],
          [352, 28],
          [64, 240],
        ].map(([x, y]) => (
          <rect
            key={`${x}-${y}`}
            x={x - 4}
            y={y - 4}
            width="8"
            height="8"
            rx="1.5"
            strokeWidth="1.5"
            className="fill-[var(--b-bg-page)] stroke-current"
          />
        ))}
      </AppSketch>
    ),
  },
];

export function Adapts() {
  const t = useT();
  const { locale } = useLocale();

  return (
    <PageSection>
      <SectionIntro title={t("homepage.adapts.title")}>
        {t("homepage.adapts.body")}{" "}
        <Link
          to={sitePathForLocale("/docs/extensions", locale)}
          className="whitespace-nowrap text-[var(--b-text-primary)] underline decoration-[var(--b-text-muted)] underline-offset-4 hover:decoration-[var(--b-text-primary)]"
        >
          {t("homepage.adapts.link")}
        </Link>
      </SectionIntro>
      <GridInner>
        <FeatureGrid>
          {PARTS.map(({ id, art }) => (
            <FeatureCell
              key={id}
              art={art}
              title={t(`homepage.adapts.${id}.title`)}
              body={t(`homepage.adapts.${id}.body`)}
            />
          ))}
        </FeatureGrid>
      </GridInner>
    </PageSection>
  );
}
