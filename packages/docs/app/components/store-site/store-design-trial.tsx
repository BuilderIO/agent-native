import { evidenceUrl } from "./store-photo-report-data";
import { Highlights } from "./store-highlights";

const stages = [
  [
    "pass",
    "Original",
    "The AI-generated SVG contains eleven pieces of text and a dashed divider.",
  ],
  [
    "FigCraft-pass",
    "FigCraft",
    "The city names lost their bold weight. The exported letters are shapes, so a recipient can’t edit the words as text.",
  ],
  [
    "Figma-pass",
    "Figma",
    "The default export looks close to the original but turns letters into shapes. Turning off Outline text kept all eleven labels editable and changed the font to Inter.",
  ],
  [
    "OpenPencil-pass",
    "OpenPencil",
    "All eleven text elements survived the export. The dashed line across the ticket became solid.",
  ],
] as const;

export function DesignTrial() {
  return (
    <section
      id="design-test"
      className="scroll-mt-32 border-t border-[var(--b-border-subtle)] pt-7"
    >
      <h2 className="m-0 text-2xl font-medium tracking-tight">
        Can you edit an AI-generated design?
      </h2>
      <p className="my-4 text-[var(--b-text-secondary)] leading-relaxed lg:max-w-[75%]">
        <Highlights text="Imagine changing the departure time after a designer sends you this ticket. We exported **the same AI-generated SVG** from three editors. OpenPencil kept the text editable. In Figma, **turn off Outline text** before exporting. FigCraft outlined the imported lettering. In a separate test, its export command kept a native label editable with outlines off." />
      </p>
      <blockquote className="mx-0 my-5 border-s-2 border-[var(--b-border-default)] ps-4 leading-relaxed lg:max-w-[75%]">
        Design a mobile rail ticket from Portland to Seattle with departure and
        arrival times, a seat number, a dashed divider and a Show ticket button.
        Use editable text.
      </blockquote>
      <div className="grid gap-6 md:grid-cols-2">
        {stages.map(([file, label, caption]) => (
          <figure className="m-0" key={label}>
            <h3 className="mb-3 font-medium">{label}</h3>
            <a
              href={evidenceUrl.replace(
                "/README.md",
                "/rail-ticket/" + file + ".svg",
              )}
            >
              <img
                loading="lazy"
                width={1280}
                height={720}
                className="w-full rounded-xl"
                alt={label + " rail ticket from Portland to Seattle, seat 12A"}
                src={"/store-preview/samples/rail-" + file + ".webp"}
              />
            </a>
            <figcaption className="mt-3 leading-relaxed text-[var(--b-text-secondary)]">
              {caption}
            </figcaption>
          </figure>
        ))}
      </div>
      <a
        className="mt-4 inline-block text-sm underline underline-offset-4"
        href={evidenceUrl.replace("/README.md", "/rail-ticket/README.md")}
      >
        Design brief, SVG files and test method
      </a>
    </section>
  );
}
