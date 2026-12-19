import { useState } from "react";
import { evidenceUrl } from "./store-photo-report-data";
import { Highlights } from "./store-highlights";

const concepts = [
  ["neon", "Gemini Neon"],
  ["sonnet", "Claude Sonnet 5.5"],
] as const;
const exportsByApp = [
  [
    "Figma-figma",
    "Figma",
    "SVG export",
    "With Outline text off, all 62 labels stayed text. Figma changed the typeface to Inter.",
  ],
  [
    "FigCraft-figma",
    "FigCraft",
    "Default SVG",
    "The default turned letters into paths. Turning off text outlines kept all 62 labels editable.",
  ],
  [
    "OpenPencil-figma",
    "OpenPencil",
    "SVG export",
    "The core exporter kept all 62 text elements. Check the spacing before you ship.",
  ],
] as const;
const directory = evidenceUrl.replace("/README.md", "/storefront/");
const image = "/store-preview/samples/storefront/";
export function DesignTrial() {
  const [selected, setSelected] = useState(0);
  const current = concepts[selected]!;
  return (
    <section
      id="design-test"
      className="min-w-0 scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        One design brief, two AI models
      </h2>
      <p className="my-4 text-[var(--b-text-secondary)] leading-relaxed lg:max-w-[75%]">
        <Highlights text="We asked two models to **design a storefront for a premium audio brand**. Both had to show a price and a way to buy. We left the rest up to them. Select a model to see its design, then open the SVG to try it in your editor." />
      </p>
      <div className="mb-4 flex flex-wrap items-center gap-4 text-sm">
        {concepts.map(([file, label], i) => (
          <button
            type="button"
            key={file}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
            className="cursor-pointer border-b-2 border-transparent py-2 text-[var(--b-text-secondary)] aria-pressed:border-white aria-pressed:text-white"
          >
            {label}
          </button>
        ))}
        <a
          className="ms-auto underline underline-offset-4"
          href={directory + current[0] + ".svg"}
        >
          View SVG
        </a>
      </div>
      <a href={directory + current[0] + ".svg"}>
        <img
          className="block w-full rounded-xl"
          width={1440}
          height={900}
          loading="lazy"
          src={image + current[0] + ".webp"}
          alt={current[1] + " design for Aural"}
        />
      </a>
      <h3 className="mb-2 mt-7 text-xl font-medium">
        Can you change the price after export?
      </h3>
      <p className="mb-5 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
        To compare editors, we used{" "}
        <a
          className="underline underline-offset-4"
          href={directory + "figma.svg"}
        >
          one shared storefront
        </a>{" "}
        from an earlier Muse run. All three editors could keep the prices
        editable. The key was whether the SVG exporter converted letters to
        outlines.
      </p>
      <dl className="m-0">
        {exportsByApp.map(([file, label, download, caption]) => (
          <div
            key={file}
            className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 border-t border-[var(--b-border-subtle)] py-4 md:grid-cols-[8rem_1fr_auto]"
          >
            <dt>{label}</dt>
            <dd className="m-0 col-span-2 row-start-2 text-[var(--b-text-secondary)] leading-relaxed md:col-span-1 md:col-start-2 md:row-start-1">
              {caption}
            </dd>
            <dd className="m-0 col-start-2 row-start-1 md:col-start-3">
              <a
                className="text-sm underline underline-offset-4"
                href={directory + file + ".svg"}
              >
                {download}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      <a
        className="mt-5 inline-block text-sm underline underline-offset-4"
        href={directory + "README.md"}
      >
        Design brief, SVGs and export settings
      </a>
    </section>
  );
}
