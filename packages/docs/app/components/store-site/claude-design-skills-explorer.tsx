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
    "Made the clearest visual leap in this run: distinctive condensed typography, a grace-period timeline that rotates vertically on phones, fifteen individual seat blocks, a hatched API forecast bar, and a dark card graphic.",
  slipped:
    "Left out a Billing & usage heading above the alert and pushed Invoice history below the opening desktop screen because the bespoke timeline and meter ticks take more vertical height.",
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
      "Already handles the responsive basics cleanly on a current Claude model: comfortable tap targets, readable long enterprise invoice IDs, working Retry and filter controls, and Invoice history peeking into the opening screen.",
    slipped:
      "Reads like a standard SaaS admin template with system sans-serif, flat progress bars, and no visual timeline showing how close the grace-period deadline is.",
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
      "Delivered the clearest enterprise status hierarchy in this run: a seven-day grace countdown that simplifies cleanly on phones, an explicit Past due header on the plan card, icon-coded invoice pills, and a blue primary action separated from the red alert.",
    slipped:
      "Kept system sans-serif rather than choosing a distinctive typeface in this run, pushed Invoice history below the opening desktop screen, and ran more self-check turns than frontend-design.",
  },
  {
    id: "ui-ux-pro-max",
    label: "UI UX Pro Max",
    desktopSrc: `${MEDIA}/ui-ux-pro-max-desktop.webp`,
    phoneSrc: `${MEDIA}/ui-ux-pro-max-phone.webp`,
    desktopAlt:
      "Harbor Cloud billing screen built with UI UX Pro Max: compact four-milestone deadline strip, three-column usage cards with inline badges, Copy button beside the Tax ID, and Invoice history visible in the opening desktop screen.",
    phoneAlt:
      "Harbor Cloud billing screen built with UI UX Pro Max at phone width: two-by-two deadline grid, stacked usage cards, Copy button beside Tax ID, and full readable invoice cards with zero horizontal overflow.",
    worked:
      "Packed the tightest desktop density so Invoice history stays visible on the opening screen, paired a compact four-milestone deadline strip with a Past due plan badge, and added a working Copy button beside the Tax ID.",
    slipped:
      "Took the longest to finish among the four runs, relies on local Python 3 for its catalog search, and looks closer to the no-skill baseline than frontend-design or Impeccable.",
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
