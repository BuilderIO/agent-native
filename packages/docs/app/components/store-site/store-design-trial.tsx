import { useState } from "react";
import { evidenceUrl } from "./store-photo-report-data";
import { Highlights } from "./store-highlights";

const concepts = [
  ["figma", "Headphones on midnight blue"],
  ["figcraft", "Dark navigation"],
  ["openpencil", "Illustrated headphones"],
] as const;
const exportsByApp = [
  [
    "Figma-figma",
    "Figma",
    "With Outline text off, all 62 labels stayed text. Figma changed the typeface to Inter.",
  ],
  [
    "FigCraft-figma",
    "FigCraft",
    "The default SVG export converted the lettering to paths. A recipient can’t retype a price directly.",
  ],
  [
    "OpenPencil-figma",
    "OpenPencil",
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
        AI generation comparison
      </h2>
      <p className="my-4 text-[var(--b-text-secondary)] leading-relaxed lg:max-w-[75%]">
        <Highlights text="We gave Muse the same brief three times. **Design a premium headphone shop** with category navigation, a hero illustration and three product cards. Explore the proposals, then see what happened when we put the first design through all three editors." />
      </p>
      <div className="grid gap-4 md:grid-cols-[3fr_1fr]">
        <a href={directory + current[0] + ".svg"}>
          <img
            src={image + current[0] + ".webp"}
            width={1440}
            height={900}
            loading="lazy"
            alt={"Aural audio storefront · " + current[1]}
            className="block w-full rounded-xl"
          />
        </a>
        <div
          className="grid grid-cols-3 gap-3 md:grid-cols-1"
          role="group"
          aria-label="AI storefront proposals"
        >
          {concepts.map(([file, label], index) => (
            <button
              type="button"
              aria-label={label}
              key={file}
              aria-pressed={selected === index}
              onClick={() => setSelected(index)}
              className="relative min-h-16 cursor-pointer overflow-hidden rounded-lg opacity-65 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-2 aria-pressed:ring-white aria-pressed:ring-offset-2 aria-pressed:ring-offset-black"
            >
              <img
                className="absolute inset-0 size-full object-cover"
                loading="lazy"
                src={image + file + ".webp"}
                alt=""
              />
            </button>
          ))}
        </div>
      </div>
      <h3 className="mb-2 mt-7 text-xl font-medium">
        Can you change the price after export?
      </h3>
      <p className="mb-5 leading-relaxed text-[var(--b-text-secondary)] lg:max-w-[75%]">
        Each editor received the same SVG. We checked whether its exported file
        still contained editable text. Select an image to inspect the actual
        file.
      </p>
      <div className="grid gap-6 md:grid-cols-3">
        {exportsByApp.map(([file, label, caption]) => (
          <figure key={file} className="m-0">
            <a href={directory + file + ".svg"}>
              <img
                src={image + file + ".webp"}
                width={1440}
                height={900}
                loading="lazy"
                alt={label + " storefront export"}
                className="w-full rounded-lg"
              />
            </a>
            <figcaption className="mt-3 text-sm leading-relaxed text-[var(--b-text-secondary)]">
              <span className="mb-1 block text-base text-[var(--b-text-primary)]">
                {label}
              </span>
              {caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <a
        className="mt-5 inline-block text-sm underline underline-offset-4"
        href={directory + "README.md"}
      >
        Design brief, SVGs and export settings
      </a>
    </section>
  );
}
