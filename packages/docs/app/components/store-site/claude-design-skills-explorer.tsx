// i18n-raw-literal-disable-file: English editorial guides have no localized route.
import { useState } from "react";

const MEDIA = "/store-preview/guides/claude-code-design-skills";

export type DesignSkillId =
  | "baseline"
  | "frontend-design"
  | "impeccable"
  | "ui-ux-pro-max";

type ViewportId = "desktop" | "phone";

interface SkillCapture {
  id: DesignSkillId;
  label: string;
  desktopSrc: string;
  phoneSrc: string;
  desktopAlt: string;
  phoneAlt: string;
  worked: string;
  slipped: string;
}

const DEFAULT_CAPTURE: SkillCapture = {
  id: "frontend-design",
  label: "frontend-design",
  desktopSrc: `${MEDIA}/frontend-design-desktop.webp`,
  phoneSrc: `${MEDIA}/frontend-design-phone.webp`,
  desktopAlt:
    "Harbor Cloud billing screen built with Anthropic frontend-design: condensed headings on cool seafoam slate, a four-stop grace-period timeline, fifteen individual seat blocks, a hatched API projection bar, and a dark Visa card with a Declined badge.",
  phoneAlt:
    "Harbor Cloud billing screen built with Anthropic frontend-design at phone width: the four-stop grace-period timeline rotates vertically above fifteen crisp seat blocks with full-width Retry payment and Update card buttons.",
  worked:
    "Changed the visual style most in this run, with condensed typography, a timeline that rotates vertically on phones, and custom meter visuals.",
  slipped:
    "Skipped a page heading above the alert and pushed Invoice history below the opening desktop screen.",
};

export const DESIGN_SKILL_CAPTURES: readonly SkillCapture[] = [
  {
    id: "baseline",
    label: "No skill",
    desktopSrc: `${MEDIA}/baseline-desktop.webp`,
    phoneSrc: `${MEDIA}/baseline-phone.webp`,
    desktopAlt:
      "Harbor Cloud billing screen built by Claude Code with no design skill: standard light gray canvas, rose failed-payment banner, flat progress bars, and Invoice history peeking into the bottom of the opening desktop screen.",
    phoneAlt:
      "Harbor Cloud billing screen built by Claude Code with no design skill at phone width: stacked cards, comfortable tap targets, and readable long invoice IDs with zero horizontal overflow.",
    worked:
      "Already nails the responsive basics on a current Claude model: readable long invoice IDs, comfortable mobile tap targets, and Invoice history peeking into the opening screen.",
    slipped:
      "Reads like a generic SaaS admin template with flat progress bars and no visual deadline timeline.",
  },
  DEFAULT_CAPTURE,
  {
    id: "impeccable",
    label: "Impeccable",
    desktopSrc: `${MEDIA}/impeccable-desktop.webp`,
    phoneSrc: `${MEDIA}/impeccable-phone.webp`,
    desktopAlt:
      "Harbor Cloud billing screen built with Impeccable: seven-day segmented grace-period countdown, deep navy Team Pro header marked Past due, fifteen seat segments, blue Retry payment action separated from the red alert, and icon-coded invoice statuses.",
    phoneAlt:
      "Harbor Cloud billing screen built with Impeccable at phone width: simplified three-label grace countdown, full-width blue Retry payment button, navy Past due card header, and stacked mobile invoice cards.",
    worked:
      "Clarified the account state best in this run, pairing a seven-day grace countdown with a navy Past due plan header and a blue primary Retry action.",
    slipped:
      "Stayed on system sans-serif, pushed Invoice history below the opening screen, and used more self-check turns than frontend-design.",
  },
  {
    id: "ui-ux-pro-max",
    label: "UI UX Pro Max",
    desktopSrc: `${MEDIA}/ui-ux-pro-max-desktop.webp`,
    phoneSrc: `${MEDIA}/ui-ux-pro-max-phone.webp`,
    desktopAlt:
      "Harbor Cloud billing screen built with UI UX Pro Max: four-milestone deadline strip, three-column usage cards with inline badges, and Invoice history peeking into the bottom of the opening desktop screen.",
    phoneAlt:
      "Harbor Cloud billing screen built with UI UX Pro Max at phone width: two-by-two deadline grid, stacked usage cards, and full readable invoice cards with zero horizontal overflow.",
    worked:
      "Added a four-milestone deadline strip and a Past due badge backed by its local palette and font lookup catalog.",
    slipped:
      "Looked closest to the no-skill baseline (with Invoice history at nearly the same height), took longest to run, and needs local Python 3.",
  },
];

export function ClaudeDesignSkillsExplorer() {
  const [skillId, setSkillId] = useState<DesignSkillId>("frontend-design");
  const [viewport, setViewport] = useState<ViewportId>("desktop");
  const active =
    DESIGN_SKILL_CAPTURES.find((item) => item.id === skillId) ??
    DEFAULT_CAPTURE;

  const isPhone = viewport === "phone";
  const src = isPhone ? active.phoneSrc : active.desktopSrc;
  const alt = isPhone ? active.phoneAlt : active.desktopAlt;

  return (
    <section
      id="compare"
      aria-labelledby="compare-heading"
      className="mt-8 grid min-w-0 gap-5 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid max-w-[68ch] gap-1.5">
          <h2
            id="compare-heading"
            className="m-0 text-2xl font-semibold tracking-tight"
          >
            Inspect each build full size
          </h2>
          <p className="m-0 text-[var(--b-text-secondary)]">
            Each screen below is one unmodified example run on the same brief;
            individual runs vary. Flip between desktop and phone to see how each
            skill handled the failed payment, usage meters, and long invoice
            IDs.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Viewport size"
          className="inline-flex rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-1 text-sm"
        >
          {(
            [
              ["desktop", "Desktop"],
              ["phone", "Phone"],
            ] as const
          ).map(([id, label]) => {
            const selected = viewport === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setViewport(id)}
                className={
                  selected
                    ? "cursor-pointer rounded-md bg-[var(--b-text-primary)] px-3 py-1.5 font-medium text-[var(--b-bg-page)]"
                    : "cursor-pointer rounded-md px-3 py-1.5 font-medium text-[var(--b-text-secondary)] hover:text-[var(--b-text-primary)]"
                }
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        role="tablist"
        aria-label="Claude Code design skill output"
        className="flex flex-wrap gap-2"
      >
        {DESIGN_SKILL_CAPTURES.map((item) => {
          const selected = item.id === active.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => setSkillId(item.id)}
              className={
                selected
                  ? "cursor-pointer rounded-lg border border-[var(--b-text-primary)] bg-[var(--b-text-primary)] px-3.5 py-2 text-sm font-medium text-[var(--b-bg-page)]"
                  : "cursor-pointer rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] px-3.5 py-2 text-sm font-medium text-[var(--b-text-primary)] hover:border-[var(--b-text-secondary)]"
              }
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <figure className="m-0 grid gap-3">
        <div className="flex justify-center overflow-hidden rounded-xl border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-2 sm:p-3">
          <img
            src={src}
            alt={alt}
            width={isPhone ? 780 : 1280}
            height={isPhone ? 1688 : 800}
            loading="lazy"
            decoding="async"
            className={
              isPhone
                ? "h-auto w-full max-w-[390px] rounded-lg border border-[var(--b-border-subtle)]"
                : "h-auto w-full rounded-lg border border-[var(--b-border-subtle)]"
            }
          />
        </div>
        <figcaption className="grid gap-2 text-sm leading-relaxed md:grid-cols-2 md:gap-6">
          <p className="m-0 text-[var(--b-text-primary)]">
            <strong>What stood out:</strong> {active.worked}
          </p>
          <p className="m-0 text-[var(--b-text-secondary)]">
            <strong>Tradeoff in this build:</strong> {active.slipped}
          </p>
        </figcaption>
      </figure>
    </section>
  );
}
