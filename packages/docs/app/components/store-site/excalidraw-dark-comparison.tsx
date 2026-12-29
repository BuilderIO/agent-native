// i18n-raw-literal-disable-file: English editorial guide interactive comparison.
import { useState } from "react";

const media = "/store-preview/guides/excalidraw-dark-mode";

export type DarkModeCaptureId = "web" | "store-base" | "store-mod" | "light";

export interface DarkModeCapture {
  id: DarkModeCaptureId;
  shortLabel: string;
  label: string;
  src: string;
  alt: string;
  summary: string;
}

export const EXCALIDRAW_DARK_CAPTURES: readonly DarkModeCapture[] = [
  {
    id: "web",
    shortLabel: "excalidraw.com",
    label: "Current excalidraw.com (Dark)",
    src: `${media}/web-dark.webp`,
    alt: "Storefront Media Pipeline diagram in current excalidraw.com dark mode: #121212 dark-gray canvas, shifted pastel vector fills, and unchanged pasted UI card and alpine lake photo.",
    summary:
      "Dark-gray #121212 canvas, unchanged pasted PNG UI card and JPEG photo, shifted vector fills, and light-mode hex in the color picker.",
  },
  {
    id: "store-base",
    shortLabel: "Store 0.18.1",
    label: "Pinned Store build 0.18.1 (Dark)",
    src: `${media}/store-base-dark.webp`,
    alt: "The same Storefront Media Pipeline diagram in the unpatched pinned Store 0.18.1 build in dark mode: #121212 canvas, dimmed white UI card (#ededed), lifted black badge (#121212), and washed-out photo shadows.",
    summary:
      "Older dark filter on #121212 gray dims pasted UI whites to #ededed, lifts blacks to #121212, and washes out photo shadows.",
  },
  {
    id: "store-mod",
    shortLabel: "Fixed Dark Mode",
    label: "Store 0.18.1 + Fixed Dark Mode",
    src: `${media}/fixed-dark-mode.webp`,
    alt: "The same Storefront Media Pipeline diagram in Store 0.18.1 with the Fixed Dark Mode mod: true #000000 black canvas, recovered crisp white UI card, black CDN badge, and alpine lake photo contrast with saturated UI blues slightly dulled, and matching dark-canvas hex codes.",
    summary:
      "True #000000 black canvas, recovered UI whites, blacks, and photo contrast on 0.18.1 (saturated screenshot blues dull slightly, e.g. #2562ec to #2b69c6), and a hex picker that matches what renders.",
  },
  {
    id: "light",
    shortLabel: "Light mode",
    label: "Light mode (baseline)",
    src: `${media}/light-mode.webp`,
    alt: "The same Storefront Media Pipeline diagram in Excalidraw light mode on a #ffffff white canvas with stored brand fills (#2563eb, #10b981, #ef4444, #ff0000, #f59e0b), pasted UI card, and alpine lake photo.",
    summary:
      "Original #ffffff canvas with exact stored brand fills, pasted UI card, and alpine lake photo.",
  },
] as const;

const captureById = Object.fromEntries(
  EXCALIDRAW_DARK_CAPTURES.map((item) => [item.id, item]),
) as Record<DarkModeCaptureId, DarkModeCapture>;

const BLUE_SWATCH_STEPS = [
  {
    title: "Light mode (stored)",
    canvasHex: "#ffffff",
    fillHex: "#2563eb",
    pickerHex: "#2563eb",
    note: "Exact stored brand blue on a white canvas. Light PNG export keeps #2563eb for unmodified shapes.",
  },
  {
    title: "Current excalidraw.com & Store 0.18.1",
    canvasHex: "#121212",
    fillHex: "#699eff",
    pickerHex: "#2563eb",
    note: "Canvas renders pale #699eff on #121212 gray, while the Hex code box still displays 2563eb.",
  },
  {
    title: "Store 0.18.1 + Fixed Dark Mode",
    canvasHex: "#000000",
    fillHex: "#65a3ff",
    pickerHex: "#65a3ff",
    note: "Same unmodified shape on #000000 black: the Hex code box shows 65a3ff, matching what appears on screen.",
  },
] as const;

function PaneSelector({
  ariaLabel,
  selected,
  onSelect,
}: {
  ariaLabel: string;
  selected: DarkModeCaptureId;
  onSelect: (id: DarkModeCaptureId) => void;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="flex flex-wrap items-center gap-1.5"
    >
      {EXCALIDRAW_DARK_CAPTURES.map((item) => {
        const active = item.id === selected;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(item.id)}
            className={
              active
                ? "cursor-pointer rounded-md border border-[var(--b-text-primary)] bg-[var(--b-text-primary)] px-2.5 py-1 text-xs font-medium text-[var(--b-bg-page)] transition-colors"
                : "cursor-pointer rounded-md border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] px-2.5 py-1 text-xs font-medium text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)]"
            }
          >
            {item.shortLabel}
          </button>
        );
      })}
    </div>
  );
}

export function ExcalidrawDarkComparison() {
  const [leftId, setLeftId] = useState<DarkModeCaptureId>("web");
  const [rightId, setRightId] = useState<DarkModeCaptureId>("store-mod");

  const left = captureById[leftId];
  const right = captureById[rightId];

  return (
    <section
      aria-labelledby="compare-heading"
      className="grid gap-6 border-t border-[var(--b-border-subtle)] py-7 md:py-9"
    >
      <div className="grid max-w-[78ch] gap-2">
        <h2
          id="compare-heading"
          className="text-2xl font-semibold leading-tight tracking-tight"
        >
          Compare the same diagram across dark modes
        </h2>
        <p className="m-0 text-[var(--b-text-secondary)]">
          Switch either side between current <code>excalidraw.com</code>, the
          pinned Agent-Native Store build (<code>0.18.1</code>), that Store
          build with <strong>Fixed Dark Mode</strong>, and the light-mode
          baseline.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <figure className="grid min-w-0 content-start gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)]">
              Left view
            </span>
            <PaneSelector
              ariaLabel="Choose left comparison mode"
              selected={leftId}
              onSelect={setLeftId}
            />
          </div>
          <img
            loading="lazy"
            decoding="async"
            width={1280}
            height={800}
            src={left.src}
            alt={left.alt}
            className="block h-auto w-full rounded-lg border border-[var(--b-border-subtle)]"
          />
          <figcaption className="text-sm text-[var(--b-text-secondary)]">
            <strong className="font-semibold text-[var(--b-text-primary)]">
              {left.label}:
            </strong>{" "}
            {left.summary}
          </figcaption>
        </figure>

        <figure className="grid min-w-0 content-start gap-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--b-text-secondary)]">
              Right view
            </span>
            <PaneSelector
              ariaLabel="Choose right comparison mode"
              selected={rightId}
              onSelect={setRightId}
            />
          </div>
          <img
            loading="lazy"
            decoding="async"
            width={1280}
            height={800}
            src={right.src}
            alt={right.alt}
            className="block h-auto w-full rounded-lg border border-[var(--b-border-subtle)]"
          />
          <figcaption className="text-sm text-[var(--b-text-secondary)]">
            <strong className="font-semibold text-[var(--b-text-primary)]">
              {right.label}:
            </strong>{" "}
            {right.summary}
          </figcaption>
        </figure>
      </div>

      <div className="grid gap-3 rounded-lg border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="m-0 text-base font-semibold text-[var(--b-text-primary)]">
            One unmodified brand blue swatch (<code>#2563eb</code>) across light
            and dark modes
          </h3>
          <a
            href={`${media}/storefront-media-pipeline.excalidraw`}
            download="storefront-media-pipeline.excalidraw"
            className="text-sm underline underline-offset-4"
          >
            Download the test .excalidraw board
          </a>
        </div>

        <div className="grid gap-3 md:grid-cols-3">
          {BLUE_SWATCH_STEPS.map((step) => (
            <div
              key={step.title}
              className="grid content-start gap-2 rounded-md border border-[var(--b-border-subtle)] bg-[var(--b-bg-page)] p-3.5"
            >
              <div className="text-sm font-semibold text-[var(--b-text-primary)]">
                {step.title}
              </div>
              <div className="flex items-center gap-3">
                <div
                  aria-hidden="true"
                  className="flex h-11 w-16 shrink-0 items-center justify-center rounded border border-[var(--b-border-subtle)] p-1.5"
                  style={{ backgroundColor: step.canvasHex }}
                >
                  <span
                    className="block h-full w-full rounded-sm"
                    style={{ backgroundColor: step.fillHex }}
                  />
                </div>
                <dl className="m-0 grid gap-0.5 text-xs text-[var(--b-text-secondary)]">
                  <div>
                    <dt className="inline">Canvas: </dt>
                    <dd className="inline font-mono text-[var(--b-text-primary)]">
                      {step.canvasHex}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Rendered fill: </dt>
                    <dd className="inline font-mono text-[var(--b-text-primary)]">
                      {step.fillHex}
                    </dd>
                  </div>
                  <div>
                    <dt className="inline">Picker hex: </dt>
                    <dd className="inline font-mono text-[var(--b-text-primary)]">
                      {step.pickerHex}
                    </dd>
                  </div>
                </dl>
              </div>
              <p className="m-0 text-xs leading-relaxed text-[var(--b-text-secondary)]">
                {step.note}
              </p>
            </div>
          ))}
        </div>

        <p className="m-0 text-xs text-[var(--b-text-secondary)]">
          Photo inside the test board:{" "}
          <a
            href="https://www.pexels.com/photo/lake-and-mountain-417074/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            James Wheeler
          </a>
          ,{" "}
          <a
            href="https://www.pexels.com/license/"
            target="_blank"
            rel="noopener noreferrer"
            className="underline underline-offset-4"
          >
            Pexels
          </a>
          .
        </p>
      </div>
    </section>
  );
}

const PICKER_VIEWS = [
  {
    id: "web-mismatch",
    label: "excalidraw.com mismatch",
    src: `${media}/web-picker-mismatch.webp`,
    alt: "Color picker in current excalidraw.com dark mode showing #2563eb in the Hex code input while the selected rectangle renders as pale sky blue #699eff.",
    caption:
      "Current excalidraw.com (and unpatched Store 0.18.1): the Hex code box says 2563eb even though the canvas renders #699eff.",
  },
  {
    id: "mod-blue",
    label: "Fixed Dark Mode (#2563eb)",
    src: `${media}/mod-picker-match.webp`,
    alt: "Color picker in Fixed Dark Mode after typing 2563eb and blurring: both the rendered swatch and the Hex code input show 2b69c5 on a true black canvas.",
    caption:
      "Fixed Dark Mode after typing 2563eb and leaving the field: dark canvas and Hex code agree at #2b69c5, and the shape’s saved light-mode color changes too.",
  },
  {
    id: "mod-red",
    label: "Saturated red gamut clamp",
    src: `${media}/mod-picker-red-clamp.webp`,
    alt: "Color picker in Fixed Dark Mode after typing ff0000 and blurring: the swatch and Hex code input both settle to #ac3f3f because pure red sits outside the dark canvas filter gamut.",
    caption:
      "Fixed Dark Mode after typing pure red ff0000 and leaving the field: both canvas and Hex code settle to #ac3f3f, while light mode stores #ff9292.",
  },
] as const;

type PickerViewId = (typeof PICKER_VIEWS)[number]["id"];

export function ExcalidrawPickerEvidence() {
  const [selected, setSelected] = useState<PickerViewId>("web-mismatch");
  const current =
    PICKER_VIEWS.find((view) => view.id === selected) ?? PICKER_VIEWS[0];

  return (
    <figure className="grid min-w-0 content-start gap-2.5">
      <div
        role="group"
        aria-label="Choose color picker view"
        className="flex flex-wrap items-center gap-1.5"
      >
        {PICKER_VIEWS.map((view) => {
          const active = view.id === selected;
          return (
            <button
              key={view.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelected(view.id)}
              className={
                active
                  ? "cursor-pointer rounded-md border border-[var(--b-text-primary)] bg-[var(--b-text-primary)] px-2.5 py-1 text-xs font-medium text-[var(--b-bg-page)] transition-colors"
                  : "cursor-pointer rounded-md border border-[var(--b-border-subtle)] bg-[var(--b-bg-raised)] px-2.5 py-1 text-xs font-medium text-[var(--b-text-secondary)] transition-colors hover:text-[var(--b-text-primary)]"
              }
            >
              {view.label}
            </button>
          );
        })}
      </div>
      <img
        loading="lazy"
        decoding="async"
        width={1280}
        height={800}
        src={current.src}
        alt={current.alt}
        className="block h-auto w-full rounded-lg border border-[var(--b-border-subtle)]"
      />
      <figcaption className="text-sm text-[var(--b-text-secondary)]">
        {current.caption}
      </figcaption>
    </figure>
  );
}
